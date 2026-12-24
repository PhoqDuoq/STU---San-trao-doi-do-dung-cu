package com.stu.marketplace.interaction.realtime;

/** Cuộc trò chuyện có tin mới hoặc vừa được đánh dấu đã đọc. */
public record ChatChanged(Long conversationId, Long buyerId, Long sellerId) {

    /** Dạng gửi qua Redis: "conversationId:buyerId:sellerId". */
    String format() {
        return conversationId + ":" + buyerId + ":" + sellerId;
    }

    static ChatChanged parse(String text) {
        String[] ids = text.split(":");
        return new ChatChanged(Long.valueOf(ids[0]), Long.valueOf(ids[1]), Long.valueOf(ids[2]));
    }
}
