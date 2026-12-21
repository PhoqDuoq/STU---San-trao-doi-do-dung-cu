package com.stu.marketplace.listing.dto;

import java.util.List;

public record PriceCheckResponse(boolean available, Long newPrice, Long newLow, Long newHigh, Integer sampleSize,
                                 Long fairLow, Long fairHigh, String verdict, List<Source> sources) {

    public record Source(String title, String source, long price) {}

    public static PriceCheckResponse unavailable() {
        return new PriceCheckResponse(false, null, null, null, null, null, null, null, List.of());
    }
}
