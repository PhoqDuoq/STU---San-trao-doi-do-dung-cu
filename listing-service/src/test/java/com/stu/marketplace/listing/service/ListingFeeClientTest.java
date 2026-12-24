package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class ListingFeeClientTest {

    @Test
    void onlyAPaidListingPasses() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/v1/billing/internal/listings/", ex -> {
            boolean paid = "k".equals(ex.getRequestHeaders().getFirst("X-Internal-Service-Key"))
                    && ex.getRequestURI().getPath().endsWith("/7/fee-paid");
            byte[] out = ("{\"success\":true,\"data\":" + paid + "}").getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, out.length);
            ex.getResponseBody().write(out);
            ex.close();
        });
        server.start();
        try {
            ListingFeeClient client = new ListingFeeClient("http://127.0.0.1:" + server.getAddress().getPort(), "k");
            assertDoesNotThrow(() -> client.requirePaid(7L));
            assertEquals(ErrorCode.LISTING_FEE_UNPAID, assertThrows(AppException.class, () -> client.requirePaid(8L)).getErrorCode());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void billingDownBlocksTheListing() {
        ListingFeeClient client = new ListingFeeClient("http://127.0.0.1:1", "k");
        assertEquals(ErrorCode.SERVICE_UNAVAILABLE, assertThrows(AppException.class, () -> client.requirePaid(7L)).getErrorCode());
    }
}
