package com.stu.marketplace.identity.dto.response;

import java.time.LocalDateTime;

/** Một phiên đăng nhập (một thiết bị). Không bao giờ chứa token hay hash. */
public record SessionResponse(String sessionId, String device, String browser, String ip, String location, LocalDateTime lastUsedAt, boolean current) {
}
