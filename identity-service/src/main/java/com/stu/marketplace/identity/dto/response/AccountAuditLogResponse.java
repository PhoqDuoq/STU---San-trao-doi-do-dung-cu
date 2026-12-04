package com.stu.marketplace.identity.dto.response;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountAuditLogResponse {
    private Long id;
    private Long actorId;
    private String actorEmail;
    private String actorRole;
    private Long targetUserId;
    private String targetEmail;
    private String targetRole;
    private String actionType;
    private String details;
    private String ipAddress;
    private LocalDateTime createdAt;
}
