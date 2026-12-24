package com.stu.marketplace.interaction.realtime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    public static final String PATH = "/api/v1/chats/ws";

    private final ChatSocket chatSocket;
    private final String[] allowedOrigins;

    public WebSocketConfig(ChatSocket chatSocket, @Value("${stu.chat.allowed-origins}") String[] allowedOrigins) {
        this.chatSocket = chatSocket;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(chatSocket, PATH).setAllowedOrigins(allowedOrigins);
    }
}
