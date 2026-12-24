package com.stu.marketplace.interaction.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

/** Hỏi identity-service (hồ sơ công khai, trường active) xem hai bên còn hoạt động không trước khi cho nhắn tin. */
@Slf4j
@Component
public class IdentityUserClient {

    static final String SENDER_GONE = "Tài khoản của bạn không còn hoạt động nên không gửi tin nhắn được.";
    static final String RECIPIENT_GONE = "Tài khoản này không còn hoạt động nên không nhận tin nhắn mới.";

    private final RestClient restClient;

    public IdentityUserClient(@Value("${identity.service.url:http://localhost:8081}") String identityServiceUrl) {
        SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
        timeouts.setConnectTimeout(2000);
        timeouts.setReadTimeout(3000);
        this.restClient = RestClient.builder().baseUrl(identityServiceUrl).requestFactory(timeouts).build();
    }

    /** Ném FORBIDDEN nếu người gửi hoặc người nhận đã ngừng hoạt động / bị khoá. */
    public void requireActive(Long senderId, Long recipientId) {
        if (!isActive(senderId)) throw new AppException(ErrorCode.FORBIDDEN, SENDER_GONE);
        if (!isActive(recipientId)) throw new AppException(ErrorCode.FORBIDDEN, RECIPIENT_GONE);
    }

    boolean isActive(Long userId) {
        try {
            JsonNode active = restClient.get().uri("/api/v1/users/{id}/public", userId)
                    .retrieve().body(JsonNode.class).path("data").path("active");
            return !active.isBoolean() || active.asBoolean();
        } catch (HttpClientErrorException.NotFound ex) {
            return false;
        } catch (Exception ex) {
            // shortcut: identity không trả lời thì vẫn cho gửi (fail-open) để chat không chết theo identity; đổi sang chặn nếu cần chặt hơn.
            log.warn("Không kiểm tra được trạng thái user {}: {}", userId, ex.getMessage());
            return true;
        }
    }
}
