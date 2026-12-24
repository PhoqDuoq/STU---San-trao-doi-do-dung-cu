package com.stu.marketplace.listing.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** Hỏi billing-service xem tin đã trả phí đăng chưa. Không hỏi được thì chặn, không cho qua. */
@Slf4j
@Component
public class ListingFeeClient {

    private final RestClient restClient;
    private final String internalServiceKey;

    public ListingFeeClient(@Value("${billing.service.url:http://localhost:8086}") String billingServiceUrl,
                            @Value("${stu.security.internal-service-key}") String internalServiceKey) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(3000);
        this.restClient = RestClient.builder().baseUrl(billingServiceUrl).requestFactory(factory).build();
        this.internalServiceKey = internalServiceKey;
    }

    public void requirePaid(Long listingId) {
        boolean paid;
        try {
            paid = restClient.get().uri("/api/v1/billing/internal/listings/{id}/fee-paid", listingId)
                    .header("X-Internal-Service-Key", internalServiceKey)
                    .retrieve().body(JsonNode.class).path("data").asBoolean();
        } catch (Exception e) {
            log.warn("Không kiểm tra được phí của tin {}: {}", listingId, e.getMessage());
            throw new AppException(ErrorCode.SERVICE_UNAVAILABLE, "Chưa kiểm tra được phí đăng tin. Tin vẫn là bản nháp, hãy thử lại sau.");
        }
        if (!paid) throw new AppException(ErrorCode.LISTING_FEE_UNPAID);
    }
}
