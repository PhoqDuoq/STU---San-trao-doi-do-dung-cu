package com.stu.marketplace.interaction.client;

import com.stu.marketplace.common.exception.AppException;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Identity giả bằng HttpServer của JDK: 1 còn hoạt động, 2 đã ngừng, 3 không tồn tại, 4 lỗi máy chủ. */
class IdentityUserClientTest {

    private HttpServer server;
    private IdentityUserClient client;

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/v1/users/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            int status = 200;
            String body = "{\"success\":true,\"data\":{\"id\":1,\"active\":true}}";
            if (path.equals("/api/v1/users/2/public")) body = "{\"success\":true,\"data\":{\"id\":2,\"active\":false}}";
            if (path.equals("/api/v1/users/3/public")) { status = 404; body = "{\"success\":false}"; }
            if (path.equals("/api/v1/users/4/public")) { status = 500; body = "{\"success\":false}"; }
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        client = new IdentityUserClient("http://127.0.0.1:" + server.getAddress().getPort());
    }

    @AfterEach
    void stop() { server.stop(0); }

    @Test
    void readsActiveFlag() {
        assertThat(client.isActive(1L)).isTrue();
        assertThat(client.isActive(2L)).isFalse();
        assertThat(client.isActive(3L)).isFalse(); // không tồn tại thì không nhắn được
        assertThat(client.isActive(4L)).isTrue();  // identity lỗi: fail-open
    }

    @Test
    void requireActiveNamesWhoIsGone() {
        client.requireActive(1L, 1L);
        assertThatThrownBy(() -> client.requireActive(2L, 1L)).isInstanceOf(AppException.class).hasMessage(IdentityUserClient.SENDER_GONE);
        assertThatThrownBy(() -> client.requireActive(1L, 2L)).isInstanceOf(AppException.class).hasMessage(IdentityUserClient.RECIPIENT_GONE);
    }
}
