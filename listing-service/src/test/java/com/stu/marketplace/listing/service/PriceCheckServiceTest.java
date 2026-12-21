package com.stu.marketplace.listing.service;

import com.stu.marketplace.listing.dto.PriceCheckResponse;
import com.stu.marketplace.listing.entity.ItemCondition;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

class PriceCheckServiceTest {

    private static PriceCheckService.SerperItem item(String title, String price) {
        return new PriceCheckService.SerperItem(title, "Shop", price);
    }

    @Test
    void parsesCommonVndFormats() {
        assertEquals(450_000L, PriceCheckService.parsePrice("450.000 ₫"));
        assertEquals(450_000L, PriceCheckService.parsePrice("₫450,000"));
        assertEquals(1_200_000L, PriceCheckService.parsePrice("1,2 triệu"));
        assertEquals(1_234_567L, PriceCheckService.parsePrice("1.234.567đ"));
        assertEquals(450_000L, PriceCheckService.parsePrice("450.000,00 VND"));
        assertEquals(350_000L, PriceCheckService.parsePrice("350k"));
        assertEquals(2_500_000L, PriceCheckService.parsePrice("2.5 tr"));
    }

    @Test
    void rejectsUnreadableOrForeignPrices() {
        assertNull(PriceCheckService.parsePrice(null));
        assertNull(PriceCheckService.parsePrice("Liên hệ"));
        assertNull(PriceCheckService.parsePrice("$12.99"));
        assertNull(PriceCheckService.parsePrice("0 ₫"));
    }

    @Test
    void fairRangeFollowsConditionAndPercent() {
        assertArrayEquals(new long[]{350_000, 650_000}, PriceCheckService.fairRange(1_000_000, ItemCondition.USED, null));
        assertArrayEquals(new long[]{800_000, 950_000}, PriceCheckService.fairRange(1_000_000, ItemCondition.NEW, null));
        // LIKE_NEW còn 45%: 0.60*0.5=0.30, 0.85*0.5=0.425
        assertArrayEquals(new long[]{300_000, 425_000}, PriceCheckService.fairRange(1_000_000, ItemCondition.LIKE_NEW, 45));
        // còn 100% với NEW: 0.95*100/90 > 0.95 nên bị kẹp
        assertEquals(950_000, PriceCheckService.fairRange(1_000_000, ItemCondition.NEW, 100)[1]);
        // còn 10% với USED: kẹp dưới 0.2
        assertEquals(200_000, PriceCheckService.fairRange(1_000_000, ItemCondition.USED, 10)[0]);
    }

    @Test
    void verdictComparesSellerPrice() {
        assertEquals("GOOD", PriceCheckService.verdict(299, 300, 600));
        assertEquals("FAIR", PriceCheckService.verdict(300, 300, 600));
        assertEquals("FAIR", PriceCheckService.verdict(600, 300, 600));
        assertEquals("HIGH", PriceCheckService.verdict(601, 300, 600));
    }

    @Test
    void marketDropsOutliersAndIrrelevantResults() {
        var market = PriceCheckService.market("Quạt bàn Senko B1612", List.of(
                item("Quạt bàn Senko B1612", "400.000 ₫"),
                item("Quat ban Senko", "₫500,000"),
                item("Quạt Senko B1612 chính hãng", "600.000đ"),
                item("Quạt Senko phụ kiện", "50.000 ₫"),       // ngoại lai < 0.5 trung vị
                item("Tủ lạnh Toshiba", "450.000 ₫"),          // không liên quan
                item("Quạt bàn Senko", "Liên hệ")))           // không đọc được
                .orElseThrow();
        assertEquals(3, market.sampleSize());
        assertEquals(500_000, market.newPrice());
        assertEquals(400_000, market.newLow());
        assertEquals(600_000, market.newHigh());
    }

    @Test
    void fewerThanThreePricesIsUnavailable() {
        assertTrue(PriceCheckService.market("Quạt Senko", List.of(item("Quạt Senko", "400.000 ₫"), item("Quạt Senko", "420.000 ₫"))).isEmpty());
        assertTrue(PriceCheckService.market("fsdfds", List.of(item("Quạt Senko", "1 ₫"), item("Áo", "2 ₫"), item("Ghế", "3 ₫"))).isEmpty());
    }

    @Test
    void secondCallUsesCacheAndMissingKeyIsUnavailable() {
        AtomicInteger calls = new AtomicInteger();
        PriceCheckService service = new PriceCheckService("test-key", "http://localhost") {
            @Override
            List<SerperItem> fetch(String query) {
                calls.incrementAndGet();
                return List.of(item("Quạt Senko", "400.000 ₫"), item("Quạt Senko", "500.000 ₫"), item("Quạt Senko", "600.000 ₫"));
            }
        };
        PriceCheckResponse first = service.check("Quạt Senko", 1L, ItemCondition.USED, null, new BigDecimal("100000"));
        PriceCheckResponse second = service.check("  quạt   SENKO ", 1L, ItemCondition.USED, null, new BigDecimal("400000"));
        assertEquals(1, calls.get());
        assertEquals("GOOD", first.verdict());
        assertEquals("HIGH", second.verdict());

        assertFalse(new PriceCheckService("", "http://localhost").check("Quạt", 1L, ItemCondition.USED, null, BigDecimal.TEN).available());
    }
}
