package com.stu.marketplace.interaction.dto;

/** Tỉ lệ người bán trả lời hội thoại trong 90 ngày; responseRate null khi dưới 3 hội thoại. */
public record ResponseStatsResponse(long total, long responded, Integer responseRate) {

    static final int MIN_CONVERSATIONS = 3;

    public static ResponseStatsResponse of(long total, long responded) {
        Integer rate = total < MIN_CONVERSATIONS ? null : (int) Math.round(responded * 100.0 / total);
        return new ResponseStatsResponse(total, responded, rate);
    }
}
