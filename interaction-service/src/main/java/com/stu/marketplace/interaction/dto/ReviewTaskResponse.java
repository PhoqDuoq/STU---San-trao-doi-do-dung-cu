package com.stu.marketplace.interaction.dto;

import java.time.LocalDateTime;

/**
 * Một dòng của trang "Đánh giá từ tôi": giao dịch chờ đánh giá (rating null) hoặc đánh giá tôi đã viết.
 * role là vai trò của người kia: SELLER hoặc BUYER.
 */
public record ReviewTaskResponse(Long conversationId, Long listingId, Long otherUserId, String role,
                                 LocalDateTime completedAt, Integer rating, String comment, LocalDateTime reviewedAt) {}
