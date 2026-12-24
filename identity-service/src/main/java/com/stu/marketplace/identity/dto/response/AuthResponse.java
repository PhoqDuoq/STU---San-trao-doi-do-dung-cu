package com.stu.marketplace.identity.dto.response;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {

    private String accessToken;
    private String refreshToken;
    @Builder.Default
    private String tokenType = "Bearer";
    private long expiresIn;
    private UserProfileResponse user;
    private Boolean verificationEmailSent;
    private String verificationMessage;
    /** Đăng nhập Google khi chưa có tài khoản: email đã được gửi liên kết đăng ký (không có token). */
    private String signupEmail;
}
