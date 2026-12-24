package com.stu.marketplace.listing.dto;

import java.time.LocalDateTime;

/** Một lần nhân sự duyệt, từ chối hoặc gỡ tin (đọc từ listing_status_history). */
public record ModerationLogResponse(Long id, Long listingId, String listingTitle, String fromStatus, String toStatus,
                                    Long actorId, String reason, LocalDateTime createdAt) {}
