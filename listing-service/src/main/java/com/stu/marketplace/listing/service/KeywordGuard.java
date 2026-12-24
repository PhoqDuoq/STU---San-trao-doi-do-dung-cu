package com.stu.marketplace.listing.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Kiểm từ khoá cấm (moderation-service) khi tin vào hàng chờ duyệt.
 * AUTO_REJECT thì chặn; FLAG_FOR_REVIEW vẫn vào hàng chờ. Không gọi được trong 3 giây thì cho qua, vì vẫn có người duyệt.
 */
@Slf4j
@Component
public class KeywordGuard {

    private final RestClient restClient;
    private final String url;

    public KeywordGuard(@Value("${stu.moderation.keyword-check-url:http://localhost:8085/api/v1/moderation/keywords/check}") String url) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(3000);
        this.restClient = RestClient.builder().requestFactory(factory).build();
        this.url = url;
    }

    public void check(String title, String description) {
        JsonNode result;
        try {
            JsonNode body = restClient.post().uri(url).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("text", (title == null ? "" : title) + "\n" + (description == null ? "" : description)))
                    .retrieve().body(JsonNode.class);
            result = body == null ? null : body.path("data");
        } catch (Exception e) {
            log.warn("Keyword check unavailable, listing goes to review queue: {}", e.getMessage());
            return;
        }
        if (result == null || !"AUTO_REJECT".equals(result.path("suggestedAction").asText())) return;
        List<String> words = new ArrayList<>();
        result.path("flaggedKeywords").forEach(w -> words.add(w.asText()));
        throw new AppException(ErrorCode.BAD_REQUEST,
                "Tin có từ không được phép đăng: " + String.join(", ", words) + ". Hãy sửa tiêu đề hoặc mô tả rồi gửi lại.");
    }
}
