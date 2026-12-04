package com.stu.marketplace.moderation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateModerationAuditLogRequest {

    @NotBlank(message = "Action type cannot be blank")
    private String actionType;

    @NotBlank(message = "Target type cannot be blank")
    private String targetType;

    @NotNull(message = "Target ID cannot be null")
    private Long targetId;

    private String reason;
}
