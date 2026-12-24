package com.stu.marketplace.identity.client;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Vị trí gần đúng (thành phố, quốc gia) theo IP, hỏi ipwho.is. Lỗi thì trả null, không bao giờ ném ra. */
@Slf4j
@Component
public class GeoIpClient {

    private static final Map<String, String> VI_CITIES = Map.of("Ho Chi Minh City", "TP. Hồ Chí Minh", "Hanoi", "Hà Nội");

    // shortcut: cache trong bộ nhớ, đầy 1000 IP thì xoá hết; chuyển sang cache có hạn nếu chạy nhiều instance.
    private final Map<String, String> cache = new ConcurrentHashMap<>();
    private final RestClient restClient;

    public GeoIpClient() {
        SimpleClientHttpRequestFactory timeouts = new SimpleClientHttpRequestFactory();
        timeouts.setConnectTimeout(1500);
        timeouts.setReadTimeout(1500);
        this.restClient = RestClient.builder().baseUrl("https://ipwho.is").requestFactory(timeouts).build();
    }

    public String locate(String ip) {
        String target = lookupTarget(ip);
        if (target == null) return null;
        String known = cache.get(target);
        if (known != null) return known;
        try {
            String place = place(restClient.get().uri("/{ip}", target).retrieve().body(JsonNode.class));
            if (place != null) {
                if (cache.size() >= 1000) cache.clear();
                cache.put(target, place);
            }
            return place;
        } catch (Exception ex) {
            log.warn("Không tra được vị trí theo IP: {}", ex.getMessage());
            return null;
        }
    }

    /**
     * IP lấy từ header nên chỉ nhận đúng dạng địa chỉ IP (null nếu sai).
     * IP nội bộ trả "": ipwho.is sẽ dùng IP công khai của máy chủ, đúng khi trình duyệt chạy cùng máy hoặc cùng mạng.
     */
    static String lookupTarget(String ip) {
        if (ip == null || !ip.matches("\\d{1,3}(\\.\\d{1,3}){3}|[0-9a-fA-F.]*:[0-9a-fA-F:.]+")) return null;
        try {
            InetAddress address = InetAddress.getByName(ip);
            return address.isLoopbackAddress() || address.isSiteLocalAddress() ? "" : ip;
        } catch (UnknownHostException ex) {
            return null;
        }
    }

    static String place(JsonNode body) {
        if (body == null || !body.path("success").asBoolean()) return null;
        String city = body.path("city").asText("");
        String country = new Locale("vi", body.path("country_code").asText("")).getDisplayCountry(new Locale("vi"));
        String place = city.isBlank() ? country : VI_CITIES.getOrDefault(city, city) + ", " + country;
        return place.isBlank() ? null : place;
    }
}
