package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.Map;

/**
 * Xác thực Google ID token (từ Google Identity Services ở frontend) và trả email trường đã được Google xác minh.
 * shortcut: gọi endpoint tokeninfo của Google mỗi lần đăng nhập, ổn với lưu lượng đồ án; khi tải lớn thì kiểm chữ ký bằng JWKS cục bộ.
 */
@Component
public class GoogleTokenVerifier {

    /** Giống SignupStartRequest: phần trước @ là MSSV. */
    static final String STU_STUDENT_EMAIL = "^[a-z0-9]{5,20}@student\\.stu\\.edu\\.vn$";

    private final String clientId;
    private final RestClient http;

    public GoogleTokenVerifier(@Value("${app.google.client-id:}") String clientId, RestClient.Builder builder) {
        this.clientId = clientId;
        this.http = builder.baseUrl("https://oauth2.googleapis.com").build();
    }

    public String verifiedStudentEmail(String idToken) {
        if (!StringUtils.hasText(clientId)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Đăng nhập Google chưa được cấu hình (GOOGLE_CLIENT_ID).");
        }
        Map<?, ?> claims;
        try {
            claims = http.get().uri("/tokeninfo?id_token={t}", idToken).retrieve().body(Map.class);
        } catch (RestClientException e) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS, "Tài khoản Google không hợp lệ hoặc đã hết hạn.");
        }
        return studentEmailFrom(claims, clientId);
    }

    /** Tách riêng để kiểm thử không cần mạng. */
    static String studentEmailFrom(Map<?, ?> claims, String clientId) {
        if (claims == null || !clientId.equals(claims.get("aud"))
                || !"true".equals(String.valueOf(claims.get("email_verified")))) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS, "Tài khoản Google không hợp lệ hoặc đã hết hạn.");
        }
        String email = String.valueOf(claims.get("email")).trim().toLowerCase();
        if (!email.matches(STU_STUDENT_EMAIL)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ chấp nhận tài khoản Google dạng MSSV@student.stu.edu.vn.");
        }
        return email;
    }
}
