package com.stu.marketplace.identity.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.util.StringUtils;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/** IP và trình duyệt của request đang xử lý (null khi không có request, ví dụ trong unit test). */
public final class ClientInfo {

    private ClientInfo() {
    }

    private static HttpServletRequest current() {
        return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs ? attrs.getRequest() : null;
    }

    /** Qua gateway thì IP thật nằm ở phần tử đầu của X-Forwarded-For. Chỉ dùng để hiển thị và ghi nhật ký. */
    public static String ip() {
        HttpServletRequest request = current();
        if (request == null) return null;
        String forwarded = request.getHeader("X-Forwarded-For");
        String ip = StringUtils.hasText(forwarded) ? forwarded.split(",")[0].trim() : request.getRemoteAddr();
        return cut(ip, 50);
    }

    public static String userAgent() {
        HttpServletRequest request = current();
        return request == null ? null : cut(request.getHeader("User-Agent"), 255);
    }

    /** Tên thiết bị của request hiện tại, chi tiết hơn User-Agent nhờ Client Hints (index.html xin bằng Accept-CH). */
    public static String deviceName() {
        HttpServletRequest request = current();
        return request == null ? null : cut(deviceName(request.getHeader("User-Agent"),
                request.getHeader("Sec-CH-UA-Model"), request.getHeader("Sec-CH-UA-Platform-Version")), 100);
    }

    /** Model chỉ có trên Android; User-Agent luôn ghi "Windows NT 10.0" nên phải nhìn platform version (từ 13 là Windows 11). */
    public static String deviceName(String ua, String modelHint, String versionHint) {
        String device = device(ua);
        String model = modelHint == null ? "" : modelHint.replace("\"", "").trim();
        if (!model.isEmpty()) return model + " (" + device + ")";
        String major = versionHint == null ? "" : versionHint.replace("\"", "").split("\\.")[0];
        if (device.equals("Windows") && major.matches("[1-9]\\d{0,2}")) return Integer.parseInt(major) >= 13 ? "Windows 11" : "Windows 10";
        return device;
    }

    /** 113.161.12.34 → 113.161.x.x; IPv6 giữ hai nhóm đầu. */
    public static String maskIp(String ip) {
        if (!StringUtils.hasText(ip)) return null;
        String[] v4 = ip.split("\\.");
        if (v4.length == 4) return v4[0] + "." + v4[1] + ".x.x";
        String[] v6 = ip.split(":");
        return v6.length > 2 ? v6[0] + ":" + v6[1] + ":x:x" : "x.x.x.x";
    }

    public static String browser(String ua) {
        if (!StringUtils.hasText(ua)) return "Trình duyệt không rõ";
        if (ua.contains("Edg/") || ua.contains("EdgA/") || ua.contains("EdgiOS/")) return "Edge";
        if (ua.contains("OPR/") || ua.contains("Opera")) return "Opera";
        if (ua.contains("coc_coc") || ua.contains("CocCoc")) return "Cốc Cốc";
        if (ua.contains("Firefox/") || ua.contains("FxiOS/")) return "Firefox";
        if (ua.contains("Chrome/") || ua.contains("CriOS/")) return "Chrome";
        if (ua.contains("Safari/")) return "Safari";
        return "Trình duyệt khác";
    }

    public static String device(String ua) {
        if (!StringUtils.hasText(ua)) return "Thiết bị không rõ";
        if (ua.contains("iPhone")) return "iPhone";
        if (ua.contains("iPad")) return "iPad";
        if (ua.contains("Android")) return "Android";
        if (ua.contains("Windows")) return "Windows";
        if (ua.contains("CrOS")) return "ChromeOS";
        if (ua.contains("Mac OS X") || ua.contains("Macintosh")) return "macOS";
        if (ua.contains("Linux")) return "Linux";
        return "Thiết bị khác";
    }

    private static String cut(String value, int max) {
        return value == null || value.length() <= max ? value : value.substring(0, max);
    }
}
