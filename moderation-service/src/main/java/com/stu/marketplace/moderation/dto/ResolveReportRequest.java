package com.stu.marketplace.moderation.dto;

import com.stu.marketplace.moderation.entity.ResolutionAction;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ResolveReportRequest {

    @NotNull(message = "Resolution action is required")
    private ResolutionAction resolutionAction;

    @NotBlank(message = "Resolution notes are required")
    @Size(max = 2000, message = "Resolution notes cannot exceed 2000 characters")
    private String resolutionNotes;

    /** Số ngày tạm khoá, bỏ trống là 7. */
    @Min(value = 1, message = "Thời gian khoá từ 1 đến 90 ngày")
    @Max(value = 90, message = "Thời gian khoá từ 1 đến 90 ngày")
    private Integer banDurationDays;
}
