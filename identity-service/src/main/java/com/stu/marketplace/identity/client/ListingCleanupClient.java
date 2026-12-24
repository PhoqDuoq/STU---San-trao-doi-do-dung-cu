package com.stu.marketplace.identity.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.stream.Collectors;

/** Gọi thẳng listing-service (không qua gateway) để ẩn tin của tài khoản vừa ngừng hoạt động. */
@Slf4j
@Component
public class ListingCleanupClient {

    private final RestClient restClient;
    private final String internalServiceKey;

    public ListingCleanupClient(
            @Value("${listing.service.url:http://localhost:8082}") String listingServiceUrl,
            @Value("${stu.security.internal-service-key}") String internalServiceKey) {
        SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
        timeouts.setConnectTimeout(3000);
        timeouts.setReadTimeout(5000);
        this.restClient = RestClient.builder().baseUrl(listingServiceUrl).requestFactory(timeouts).build();
        this.internalServiceKey = internalServiceKey;
    }

    /** true nếu listing-service đã ẩn xong; lỗi chỉ ghi log, không ném ra. */
    public boolean hideAllListings(Long userId, String reason) {
        try {
            restClient.post()
                    .uri("/api/v1/listings/internal/users/{id}/hide-all?reason={reason}", userId, reason)
                    .header("X-Internal-Service-Key", internalServiceKey)
                    .retrieve()
                    .toBodilessEntity();
            return true;
        } catch (Exception ex) {
            log.warn("Không ẩn được tin của user {}: {}", userId, ex.getMessage());
            return false;
        }
    }

    /** Tin ẩn đã quá hạn, đang chờ dọn; bỏ qua tin của các người bán keepSellers. */
    public JsonNode dueListings(List<Long> keepSellers) {
        return call(HttpMethod.GET, "/api/v1/listings/internal/cleanup" + keep(keepSellers));
    }

    public int purgeHiddenListings(List<Long> keepSellers) {
        return call(HttpMethod.POST, "/api/v1/listings/internal/cleanup" + keep(keepSellers)).asInt();
    }

    public int purgeListingsOf(Long userId) {
        return call(HttpMethod.DELETE, "/api/v1/listings/internal/users/" + userId + "/listings").asInt();
    }

    private static String keep(List<Long> sellers) {
        return "?keepSellers=" + sellers.stream().map(String::valueOf).collect(Collectors.joining(","));
    }

    private JsonNode call(HttpMethod method, String uri) {
        try {
            return restClient.method(method).uri(uri)
                    .header("X-Internal-Service-Key", internalServiceKey)
                    .retrieve()
                    .body(JsonNode.class)
                    .path("data");
        } catch (RestClientException ex) {
            log.warn("{} {} lỗi: {}", method, uri, ex.getMessage());
            throw new AppException(ErrorCode.SERVICE_UNAVAILABLE, "Không gọi được dịch vụ tin đăng. Hãy thử lại sau.");
        }
    }
}
