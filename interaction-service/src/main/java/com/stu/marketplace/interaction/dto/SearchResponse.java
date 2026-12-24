package com.stu.marketplace.interaction.dto;

import java.time.LocalDateTime;

public record SearchResponse(Long id, String label, String query, LocalDateTime createdAt) {
}
