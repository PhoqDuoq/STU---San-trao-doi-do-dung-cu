package com.stu.marketplace.interaction.dto;

import java.time.LocalDateTime;

/** Người đã nhắn về tin của người bán, dùng khi chọn "đã bán cho ai". */
public record BuyerCandidateResponse(Long conversationId, Long buyerId, LocalDateTime lastMessageAt) {}
