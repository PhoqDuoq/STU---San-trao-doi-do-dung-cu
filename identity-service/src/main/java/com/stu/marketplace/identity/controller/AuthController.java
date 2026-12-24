package com.stu.marketplace.identity.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.dto.request.*;
import com.stu.marketplace.identity.dto.response.AuthResponse;
import com.stu.marketplace.identity.dto.response.SignupProfileResponse;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.security.JwtAuthenticationFilter;
import com.stu.marketplace.identity.security.UserPrincipal;
import com.stu.marketplace.identity.service.AuthService;
import com.stu.marketplace.identity.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final UserService userService;

    @PostMapping("/signup/start")
    public ResponseEntity<ApiResponse<Map<String, Object>>> startSignup(
            @Valid @RequestBody SignupStartRequest request) {
        Map<String, Object> result = authService.startSignup(request.getEmail());
        return ResponseEntity.ok(ApiResponse.success(String.valueOf(result.get("message")), result));
    }

    @PostMapping("/signup/verify")
    public ResponseEntity<ApiResponse<Map<String, String>>> verifySignup(@Valid @RequestBody SignupVerifyRequest request) {
        return ResponseEntity.ok(ApiResponse.success(Map.of("token", authService.verifySignup(request))));
    }

    @GetMapping("/signup/profile")
    public ResponseEntity<ApiResponse<SignupProfileResponse>> signupProfile(@RequestParam String token) {
        return ResponseEntity.ok(ApiResponse.success(authService.signupProfile(token)));
    }

    @PostMapping("/signup/complete")
    public ResponseEntity<ApiResponse<AuthResponse>> completeSignup(@Valid @RequestBody SignupCompleteRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("User registered successfully", authService.completeSignup(request)));
    }

    @PostMapping("/google")
    public ResponseEntity<ApiResponse<AuthResponse>> google(
            @Valid @RequestBody GoogleLoginRequest request) {
        return ResponseEntity.ok(ApiResponse.success("Google sign-in processed", authService.googleLogin(request.getIdToken())));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.success("Login successful", response));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<AuthResponse>> refreshToken(@Valid @RequestBody RefreshTokenRequest request) {
        AuthResponse response = authService.refreshToken(request);
        return ResponseEntity.ok(ApiResponse.success("Token refreshed successfully", response));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestAttribute(value = JwtAuthenticationFilter.SESSION_ATTRIBUTE, required = false) String sessionId) {
        if (userPrincipal != null) {
            authService.logout(userPrincipal.getId(), sessionId);
        }
        return ResponseEntity.ok(ApiResponse.success("Logout successful", null));
    }

    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getProfile(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        if (userPrincipal == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }
        UserProfileResponse response = userService.getProfile(userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request);
        return ResponseEntity.ok(ApiResponse.success("If the account exists, a reset code has been sent", null));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request);
        return ResponseEntity.ok(ApiResponse.success("Password has been reset successfully", null));
    }

    @GetMapping("/verify-email")
    public ResponseEntity<ApiResponse<UserProfileResponse>> verifyEmailGet(@RequestParam String token) {
        UserProfileResponse response = authService.verifyEmail(token);
        return ResponseEntity.ok(ApiResponse.success("Email verified successfully", response));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<UserProfileResponse>> verifyEmailPost(@RequestBody Map<String, String> request) {
        String token = request != null ? request.get("token") : null;
        if (token == null || token.isBlank()) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS, "Token is required");
        }
        UserProfileResponse response = authService.verifyEmail(token);
        return ResponseEntity.ok(ApiResponse.success("Email verified successfully", response));
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<ApiResponse<Map<String, Object>>> resendVerification(
            @RequestBody Map<String, String> request,
            @RequestHeader(value = "Origin", required = false) String origin) {
        String email = request != null ? request.get("email") : null;
        if (email == null || email.isBlank()) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Vui lòng cung cấp địa chỉ email.");
        }
        Map<String, Object> result = authService.resendVerification(email, origin);
        boolean sent = Boolean.TRUE.equals(result.get("sent"));
        String message = String.valueOf(result.getOrDefault("message", "Verification email processed"));
        return ResponseEntity.ok(ApiResponse.success(sent ? message : message, result));
    }

    @PutMapping("/password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestAttribute(value = JwtAuthenticationFilter.SESSION_ATTRIBUTE, required = false) String sessionId,
            @Valid @RequestBody com.stu.marketplace.identity.dto.request.ChangePasswordRequest request) {
        if (userPrincipal == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }
        authService.changePassword(userPrincipal.getId(), sessionId, request);
        return ResponseEntity.ok(ApiResponse.success("Đã đổi mật khẩu. Các thiết bị khác sẽ phải đăng nhập lại.", null));
    }
}
