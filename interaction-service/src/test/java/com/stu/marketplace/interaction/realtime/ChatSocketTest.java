package com.stu.marketplace.interaction.realtime;

import com.stu.marketplace.interaction.security.JwtTokenValidator;
import com.stu.marketplace.interaction.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.util.HashMap;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ChatSocketTest {

    private final JwtTokenValidator validator = mock(JwtTokenValidator.class);
    private ChatSocket socket = socketWith(null);

    @BeforeEach
    void tokens() {
        for (long id : new long[]{10, 20, 30}) when(validator.parseToken("token-" + id)).thenReturn(UserPrincipal.builder().id(id).build());
    }

    private WebSocketSession connect(String id, String token) throws Exception {
        WebSocketSession session = mock(WebSocketSession.class);
        when(session.getId()).thenReturn(id);
        when(session.isOpen()).thenReturn(true);
        when(session.getAttributes()).thenReturn(new HashMap<>());
        socket.handleTextMessage(session, new TextMessage(token));
        return session;
    }

    private ChatSocket socketWith(StringRedisTemplate redis) {
        var beans = new org.springframework.beans.factory.support.StaticListableBeanFactory();
        if (redis != null) beans.addBean("redis", redis);
        return new ChatSocket(validator, beans.getBeanProvider(StringRedisTemplate.class));
    }

    @Test
    void onlyParticipantsAreNotifiedOnEveryOpenTab() throws Exception {
        WebSocketSession buyerTab1 = connect("a", "token-10");
        WebSocketSession buyerTab2 = connect("b", "token-10");
        WebSocketSession seller = connect("c", "token-20");
        WebSocketSession stranger = connect("d", "token-30");
        verify(stranger).sendMessage(new TextMessage("0"));

        socket.onChatChanged(new ChatChanged(7L, 10L, 20L));
        for (WebSocketSession s : new WebSocketSession[]{buyerTab1, buyerTab2, seller}) verify(s, timeout(2000)).sendMessage(new TextMessage("7"));
        verify(stranger, never()).sendMessage(new TextMessage("7"));

        socket.afterConnectionClosed(buyerTab1, CloseStatus.NORMAL);
        socket.onChatChanged(new ChatChanged(8L, 10L, 20L));
        verify(buyerTab2, timeout(2000)).sendMessage(new TextMessage("8"));
        verify(seller, timeout(2000)).sendMessage(new TextMessage("8"));
        verify(buyerTab1, never()).sendMessage(new TextMessage("8"));
    }

    @Test
    void withRedisTheListenerDeliversAndABrokenRedisFallsBackToLocal() throws Exception {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        socket = socketWith(redis);
        WebSocketSession buyer = connect("a", "token-10");

        when(redis.convertAndSend(ChatSocket.CHANNEL, "7:10:20")).thenReturn(2L);
        socket.onChatChanged(new ChatChanged(7L, 10L, 20L));
        verify(redis, timeout(2000)).convertAndSend(ChatSocket.CHANNEL, "7:10:20");
        verify(buyer, after(200).never()).sendMessage(new TextMessage("7")); // chờ Redis phát lại, không báo hai lần
        socket.deliver(ChatChanged.parse("7:10:20"));
        verify(buyer).sendMessage(new TextMessage("7"));

        when(redis.convertAndSend(ChatSocket.CHANNEL, "8:10:20")).thenThrow(new RedisConnectionFailureException("down"));
        socket.onChatChanged(new ChatChanged(8L, 10L, 20L));
        verify(buyer, timeout(2000)).sendMessage(new TextMessage("8"));
    }

    @Test
    void invalidTokenIsDisconnected() throws Exception {
        WebSocketSession session = connect("x", "bad");
        verify(session).close(CloseStatus.POLICY_VIOLATION);
        verify(session, never()).sendMessage(any());
    }
}
