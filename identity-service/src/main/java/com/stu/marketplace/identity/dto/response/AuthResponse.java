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
}
