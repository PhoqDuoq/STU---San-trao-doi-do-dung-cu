package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class KeywordGuardTest {

    private HttpServer server;
    private final AtomicReference<String> reply = new AtomicReference<>();
    private final AtomicReference<String> received = new AtomicReference<>();

    private String start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/check", ex -> {
            received.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] out = reply.get().getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, out.length);
            ex.getResponseBody().write(out);
            ex.close();
        });
        server.start();
        return "http://127.0.0.1:" + server.getAddress().getPort() + "/check";
    }

    @AfterEach
    void stop() { if (server != null) server.stop(0); }

    @Test
    void autoRejectBlocksAndNamesTheWords() throws Exception {
        KeywordGuard guard = new KeywordGuard(start());
        reply.set("{\"success\":true,\"data\":{\"clean\":false,\"flaggedKeywords\":[\"thuốc lá điện tử\"],\"suggestedAction\":\"AUTO_REJECT\"}}");
        AppException ex = assertThrows(AppException.class, () -> guard.check("Bán thuốc lá điện tử", "còn mới"));
        assertEquals(ErrorCode.BAD_REQUEST, ex.getErrorCode());
        assertTrue(ex.getMessage().contains("thuốc lá điện tử"));
        assertTrue(received.get().contains("Bán thuốc lá điện tử"));
    }

    @Test
    void flagForReviewAndCleanPass() throws Exception {
        KeywordGuard guard = new KeywordGuard(start());
        reply.set("{\"success\":true,\"data\":{\"clean\":false,\"flaggedKeywords\":[\"zalo\"],\"suggestedAction\":\"FLAG_FOR_REVIEW\"}}");
        assertDoesNotThrow(() -> guard.check("Giáo trình", "liên hệ zalo"));
        reply.set("{\"success\":true,\"data\":{\"clean\":true,\"flaggedKeywords\":[],\"suggestedAction\":\"PASS\"}}");
        assertDoesNotThrow(() -> guard.check("Giáo trình", "mới"));
    }

    @Test
    void moderationServiceDownLetsTheListingThrough() {
        KeywordGuard guard = new KeywordGuard("http://127.0.0.1:1/check"); // không có gì lắng nghe
        assertDoesNotThrow(() -> guard.check("Giáo trình", "mới"));
    }
}
