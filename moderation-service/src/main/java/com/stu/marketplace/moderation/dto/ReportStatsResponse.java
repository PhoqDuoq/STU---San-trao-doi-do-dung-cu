package com.stu.marketplace.moderation.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** Thống kê báo cáo cho trang quản trị/kiểm duyệt. */
public record ReportStatsResponse(int days, Map<String, Long> byStatus, List<DailyResolved> daily, List<ModeratorResolved> byModerator) {
    public record DailyResolved(LocalDate date, long resolved) {}
    public record ModeratorResolved(Long moderatorId, long resolved, LocalDateTime lastResolvedAt) {}
}
