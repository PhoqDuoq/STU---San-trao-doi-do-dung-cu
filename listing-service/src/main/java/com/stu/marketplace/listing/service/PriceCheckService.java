package com.stu.marketplace.listing.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.stu.marketplace.listing.dto.PriceCheckResponse;
import com.stu.marketplace.listing.entity.ItemCondition;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** "Khoảng giá hợp lý": giá hàng mới từ Serper /shopping nhân hệ số theo tình trạng. */
@Slf4j
@Service
public class PriceCheckService {

    // shortcut: hệ số ước lượng tay, chỉnh lại khi có dữ liệu tin SOLD thật
    static final Map<ItemCondition, double[]> FACTORS = Map.of(
            ItemCondition.NEW, new double[]{0.80, 0.95},
            ItemCondition.LIKE_NEW, new double[]{0.60, 0.85},
            ItemCondition.USED, new double[]{0.35, 0.65});
    static final int MIN_SAMPLES = 3;
    static final Duration CACHE_TTL = Duration.ofDays(7);
    private static final Pattern NUMBER = Pattern.compile("\\d+(?:[.,]\\d+)*");

    @JsonIgnoreProperties(ignoreUnknown = true)
    record SerperItem(String title, String source, String price) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record SerperResponse(List<SerperItem> shopping) {}
    /** Phần giá hàng mới, không phụ thuộc giá/tình trạng của từng tin nên cache được. */
    record Market(long newPrice, long newLow, long newHigh, int sampleSize, List<PriceCheckResponse.Source> sources) {}
    private record CacheEntry(Optional<Market> market, Instant expiresAt) {}

    // shortcut: cache trong bộ nhớ, mất khi khởi động lại service; chuyển sang bảng DB nếu chạy nhiều instance
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();
    private final String apiKey;
    private final RestClient restClient;

    public PriceCheckService(@Value("${serper.api-key:}") String apiKey,
                             @Value("${serper.url:https://google.serper.dev}") String baseUrl) {
        this.apiKey = apiKey;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(5000);
        this.restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public PriceCheckResponse check(String title, Long categoryId, ItemCondition condition, Integer conditionPercent, BigDecimal price) {
        if (apiKey == null || apiKey.isBlank() || title == null || title.isBlank() || price == null) return PriceCheckResponse.unavailable();
        String key = normalize(title) + "|" + categoryId;
        CacheEntry entry = cache.get(key);
        if (entry != null && entry.expiresAt().isAfter(Instant.now())) {
            log.debug("price-check cache hit: {}", key);
        } else {
            List<SerperItem> items;
            try {
                items = fetch(title.trim());
            } catch (Exception e) {
                log.warn("Serper shopping lookup failed: {}", e.getMessage());
                return PriceCheckResponse.unavailable(); // lỗi mạng không cache, lần sau thử lại
            }
            entry = new CacheEntry(market(title, items), Instant.now().plus(CACHE_TTL));
            log.info("Serper trả {} kết quả cho \"{}\", dùng được: {}", items.size(), title.trim(), entry.market().map(Market::sampleSize).orElse(0));
            if (items.isEmpty()) return PriceCheckResponse.unavailable(); // Serper trả rỗng (hết credit, lỗi tạm): không cache, lần sau gọi lại
            cache.put(key, entry);
        }
        return entry.market().map(m -> respond(m, condition, conditionPercent, price.longValue())).orElse(PriceCheckResponse.unavailable());
    }

    /** Gọi Serper; tách riêng để test đếm lượt gọi. */
    List<SerperItem> fetch(String query) {
        log.info("Serper shopping call for \"{}\"", query);
        SerperResponse body = restClient.post().uri("/shopping")
                .header("X-API-KEY", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("q", query, "gl", "vn", "hl", "vi"))
                .retrieve().body(SerperResponse.class);
        return body == null || body.shopping() == null ? List.of() : body.shopping();
    }

    /** Lọc kết quả liên quan, đọc giá, bỏ ngoại lai. Dưới 3 giá hợp lệ thì trả rỗng. */
    static Optional<Market> market(String title, List<SerperItem> items) {
        Set<String> tokens = new HashSet<>();
        for (String t : stripAccents(normalize(title)).split(" ")) if (t.length() >= 3) tokens.add(t);
        List<PriceCheckResponse.Source> found = new ArrayList<>();
        for (SerperItem item : items) {
            if (item == null || item.title() == null) continue;
            String itemTitle = stripAccents(normalize(item.title()));
            if (tokens.stream().noneMatch(itemTitle::contains)) continue; // kết quả không dính chữ nào của tiêu đề: bỏ (tránh tên rác)
            Long p = parsePrice(item.price());
            if (p != null) found.add(new PriceCheckResponse.Source(item.title(), item.source(), p));
        }
        if (found.size() < MIN_SAMPLES) return Optional.empty();
        long rawMedian = median(found.stream().map(PriceCheckResponse.Source::price).toList());
        List<PriceCheckResponse.Source> kept = found.stream()
                .filter(s -> s.price() >= rawMedian * 0.5 && s.price() <= rawMedian * 2.0).toList();
        if (kept.size() < MIN_SAMPLES) return Optional.empty();
        List<Long> prices = kept.stream().map(PriceCheckResponse.Source::price).toList();
        return Optional.of(new Market(median(prices), Collections.min(prices), Collections.max(prices), kept.size(),
                kept.subList(0, Math.min(3, kept.size()))));
    }

    static PriceCheckResponse respond(Market m, ItemCondition condition, Integer percent, long price) {
        long[] fair = fairRange(m.newPrice(), condition, percent);
        return new PriceCheckResponse(true, m.newPrice(), m.newLow(), m.newHigh(), m.sampleSize(),
                fair[0], fair[1], verdict(price, fair[0], fair[1]), m.sources());
    }

    static long[] fairRange(long newPrice, ItemCondition condition, Integer percent) {
        double[] f = FACTORS.getOrDefault(condition, FACTORS.get(ItemCondition.USED));
        double lo = f[0], hi = f[1];
        if (percent != null && percent > 0) {
            double k = percent / 90.0;
            lo = clamp(lo * k); hi = clamp(hi * k);
        }
        return new long[]{Math.round(newPrice * lo), Math.round(newPrice * hi)};
    }

    static String verdict(long price, long fairLow, long fairHigh) {
        return price < fairLow ? "GOOD" : price <= fairHigh ? "FAIR" : "HIGH";
    }

    /** Đọc "450.000 ₫", "₫450,000", "1,2 triệu", "350k" sang VND; không đọc được thì null. */
    static Long parsePrice(String raw) {
        if (raw == null) return null;
        String s = raw.toLowerCase(Locale.ROOT).trim();
        if (s.contains("$") || s.contains("usd") || s.contains("€")) return null;
        Matcher m = NUMBER.matcher(s);
        if (!m.find()) return null;
        String num = m.group();
        double multiplier = s.contains("triệu") || s.matches(".*\\d\\s*tr\\b.*") ? 1_000_000 : s.matches(".*\\d\\s*(k|nghìn|ngàn)\\b.*") ? 1_000 : 1;
        double value;
        if (multiplier > 1) {
            value = Double.parseDouble(num.replace(',', '.').replaceAll("\\.(?=.*\\.)", "")); // "1,2 triệu" → 1.2
        } else {
            num = num.replaceAll("[.,]\\d{1,2}$", ""); // bỏ phần lẻ ",00"
            value = Double.parseDouble(num.replaceAll("[.,]", ""));
        }
        long vnd = Math.round(value * multiplier);
        return vnd > 0 ? vnd : null;
    }

    static long median(List<Long> values) {
        List<Long> sorted = new ArrayList<>(values);
        Collections.sort(sorted);
        int n = sorted.size();
        return n % 2 == 1 ? sorted.get(n / 2) : (sorted.get(n / 2 - 1) + sorted.get(n / 2)) / 2;
    }

    static String normalize(String text) {
        return text.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }

    private static String stripAccents(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('đ', 'd');
    }

    private static double clamp(double v) {
        return Math.max(0.2, Math.min(0.95, v));
    }
}
