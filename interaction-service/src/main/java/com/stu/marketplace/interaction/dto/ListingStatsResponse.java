package com.stu.marketplace.interaction.dto;

/** Chỉ số đếm, không lộ ai đã xem hay ai đã nhắn. */
public record ListingStatsResponse(Long listingId, long views, long chats) {
}
