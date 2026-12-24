package com.stu.marketplace.interaction.realtime;

import com.stu.marketplace.interaction.security.JwtTokenValidator;
import com.stu.marketplace.interaction.security.UserPrincipal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

/**
 * Báo cho trình duyệt biết cuộc trò chuyện nào vừa thay đổi; nội dung tin vẫn lấy qua API (nơi kiểm tra quyền).
 * Client gửi access token ở tin đầu tiên (không để trên URL vì lọt vào log). Server gửi "0" khi nhận, sau đó là id cuộc trò chuyện.
 */
// shortcut: kết nối không đóng khi token hết hạn (chỉ lộ id); đóng theo hạn token nếu sau này gửi cả nội dung.
@Slf4j
@Component
public class ChatSocket extends TextWebSocketHandler {

    static final String CHANNEL = "stu:chat";
    static final int AUTH_TIMEOUT_SECONDS = 10;
    private static final String USER_ID = "userId";

    private final JwtTokenValidator tokenValidator;
    /** null khi không cấu hình REDIS_HOST: chỉ báo cho trình duyệt nối vào chính instance này. */
    private final StringRedisTemplate redis;
    /** userId → (id kết nối → kết nối): một người có thể mở nhiều tab, nhiều thiết bị. */
    private final Map<Long, Map<String, WebSocketSession>> online = new ConcurrentHashMap<>();

    public ChatSocket(JwtTokenValidator tokenValidator, ObjectProvider<StringRedisTemplate> redis) {
        this.tokenValidator = tokenValidator;
        this.redis = redis.getIfAvailable();
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        CompletableFuture.delayedExecutor(AUTH_TIMEOUT_SECONDS, TimeUnit.SECONDS).execute(() -> {
            if (session.isOpen() && !session.getAttributes().containsKey(USER_ID)) close(session);
        });
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        if (session.getAttributes().containsKey(USER_ID)) return;
        UserPrincipal user = tokenValidator.parseToken(message.getPayload());
        if (user == null) {
            close(session);
            return;
        }
        session.getAttributes().put(USER_ID, user.getId());
        WebSocketSession safe = new ConcurrentWebSocketSessionDecorator(session, 5000, 16 * 1024);
        online.compute(user.getId(), (id, open) -> {
            Map<String, WebSocketSession> sessions = open == null ? new ConcurrentHashMap<>() : open;
            sessions.put(session.getId(), safe);
            return sessions;
        });
        send(safe, "0");
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        if (session.getAttributes().get(USER_ID) instanceof Long userId) {
            online.computeIfPresent(userId, (id, open) -> {
                open.remove(session.getId());
                return open.isEmpty() ? null : open;
            });
        }
    }

    /** Chạy sau khi MySQL đã commit, ở luồng khác để một trình duyệt chậm không giữ chân người gửi. */
    @TransactionalEventListener
    public void onChatChanged(ChatChanged event) {
        CompletableFuture.runAsync(() -> {
            if (!publish(event)) deliver(event);
        });
    }

    /** true nếu có instance nào nghe được qua Redis (gồm cả instance này); Redis hỏng thì false để báo tại chỗ. */
    private boolean publish(ChatChanged event) {
        if (redis == null) return false;
        try {
            Long receivers = redis.convertAndSend(CHANNEL, event.format());
            return receivers != null && receivers > 0;
        } catch (Exception ex) {
            log.warn("Redis không dùng được, chỉ báo chat trong instance này: {}", ex.getMessage());
            return false;
        }
    }

    void deliver(ChatChanged event) {
        Stream.of(event.buyerId(), event.sellerId())
                .flatMap(userId -> online.getOrDefault(userId, Map.of()).values().stream())
                .forEach(session -> send(session, event.conversationId().toString()));
    }

    private static void send(WebSocketSession session, String text) {
        try {
            if (session.isOpen()) session.sendMessage(new TextMessage(text));
        } catch (Exception ex) {
            log.debug("Không gửi được qua WebSocket {}: {}", session.getId(), ex.getMessage());
        }
    }

    private static void close(WebSocketSession session) {
        try {
            session.close(CloseStatus.POLICY_VIOLATION);
        } catch (Exception ex) {
            log.debug("Không đóng được WebSocket {}: {}", session.getId(), ex.getMessage());
        }
    }
}
