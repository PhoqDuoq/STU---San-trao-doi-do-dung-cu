package com.stu.marketplace.interaction.dto;

import java.time.LocalDateTime;

public record ViewResponse(Long listingId, Long categoryId, LocalDateTime viewedAt) {
}
