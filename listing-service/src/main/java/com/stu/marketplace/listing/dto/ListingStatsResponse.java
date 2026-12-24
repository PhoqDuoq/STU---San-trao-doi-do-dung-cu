package com.stu.marketplace.listing.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** Thống kê tin cho trang quản trị/kiểm duyệt. Danh mục con đã cộng vào danh mục gốc. */
public record ListingStatsResponse(
        int days,
        Map<String, Long> byStatus,
        List<CategoryCount> byCategory,
        List<SellerCount> bySeller,
        List<DailyReview> daily,
        List<ModeratorReview> byModerator,
        List<CategoryApproval> approvalByCategory) {

    public record CategoryCount(Long categoryId, String name, boolean active, long count) {}
    public record SellerCount(Long sellerId, long count) {}
    public record DailyReview(LocalDate date, long approved, long rejected) {}
    public record ModeratorReview(Long moderatorId, long reviewed, LocalDateTime lastReviewedAt) {}
    public record CategoryApproval(Long categoryId, String name, long approved, long rejected) {}
}
