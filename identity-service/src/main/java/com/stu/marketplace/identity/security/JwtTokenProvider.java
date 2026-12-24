package com.stu.marketplace.identity.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Date;
import java.util.List;

/** Tạo và đọc JWT của hệ thống. Các service khác chỉ đọc bằng JwtTokenValidator của riêng mình. */
@Slf4j
@Component
public class JwtTokenProvider {

    private final SecretKey key;
    private final long expirationMs;

    public JwtTokenProvider(
            @Value("${jwt.secret:404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970}") String secret,
            @Value("${jwt.expiration-ms:900000}") long expirationMs) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    /** sessionId đi vào claim "sid" để biết phiên nào là "Thiết bị này". */
    public String generateAccessToken(UserPrincipal userPrincipal, String sessionId) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + expirationMs);

        List<String> roles = userPrincipal.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .toList();

        return Jwts.builder()
                .subject(userPrincipal.getId().toString())
                .claim("email", userPrincipal.getEmail())
                .claim("studentCode", userPrincipal.getStudentCode())
                .claim("accountStatus", userPrincipal.getAccountStatus() != null ? userPrincipal.getAccountStatus().name() : "ACTIVE")
                .claim("roles", roles)
                .claim("sid", sessionId)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(key)
                .compact();
    }

    public String generateRawRefreshToken() {
        SecureRandom random = new SecureRandom();
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not available", e);
        }
    }

    public Long getUserIdFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        return Long.parseLong(claims.getSubject());
    }

    /** Claim "sid" của access token, hoặc null với token cũ không có sid. */
    public String getSessionId(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().get("sid", String.class);
    }

    public boolean validateToken(String token) {
        try {
            Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            log.error("Invalid JWT token: {}", e.getMessage());
            return false;
        }
    }

    public String generateEmailVerificationToken(Long userId, String email) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + 86400000L); // 24 hours

        return Jwts.builder()
                .subject(userId.toString())
                .claim("email", email)
                .claim("purpose", "EMAIL_VERIFICATION")
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(key)
                .compact();
    }

    public boolean validateEmailVerificationToken(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            return "EMAIL_VERIFICATION".equals(claims.get("purpose"));
        } catch (JwtException | IllegalArgumentException e) {
            log.error("Invalid email verification token: {}", e.getMessage());
            return false;
        }
    }

    /** Token trong liên kết đăng ký: chưa có user nên không có subject (bộ lọc JWT không thể dùng nó làm access token). */
    public String generateSignupToken(String email) {
        Date now = new Date();
        return Jwts.builder()
                .claim("email", email)
                .claim("purpose", "SIGNUP")
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 15 * 60 * 1000L))
                .signWith(key)
                .compact();
    }

    /** Trả email trong token đăng ký, hoặc null nếu token sai/hết hạn/không đúng mục đích. */
    public String getSignupEmail(String token) {
        try {
            Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            return "SIGNUP".equals(claims.get("purpose")) ? claims.get("email", String.class) : null;
        } catch (JwtException | IllegalArgumentException e) {
            return null;
        }
    }

    public long getExpirationMs() {
        return expirationMs;
    }
}
