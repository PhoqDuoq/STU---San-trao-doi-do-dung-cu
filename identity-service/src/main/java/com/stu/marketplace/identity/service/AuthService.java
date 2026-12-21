package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.dto.request.*;
import com.stu.marketplace.identity.dto.response.AuthResponse;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.entity.*;
import com.stu.marketplace.identity.repository.PasswordResetTokenRepository;
import com.stu.marketplace.identity.repository.RefreshTokenRepository;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import com.stu.marketplace.identity.security.JwtTokenProvider;
import com.stu.marketplace.identity.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider tokenProvider;
    private final EmailService emailService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        return register(request, null);
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String requestOrigin) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new AppException(ErrorCode.USER_ALREADY_EXISTS);
        }

        if (StringUtils.hasText(request.getStudentCode()) && userRepository.existsByStudentCode(request.getStudentCode())) {
            throw new AppException(ErrorCode.STUDENT_CODE_ALREADY_EXISTS);
        }

        Role studentRole = roleRepository.findByCode("STUDENT")
                .orElseGet(() -> roleRepository.save(Role.builder()
                        .code("STUDENT")
                        .name("Sinh viên STU")
                        .build()));

        User user = User.builder()
                .email(request.getEmail().trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName().trim())
                .studentCode(StringUtils.hasText(request.getStudentCode()) ? request.getStudentCode().trim().toUpperCase() : null)
                .phone(request.getPhone())
                .verificationStatus(VerificationStatus.PENDING)
                .accountStatus(AccountStatus.ACTIVE)
                .roles(new HashSet<>(Collections.singletonList(studentRole)))
                .build();

        user = userRepository.save(user);

        UserPrincipal principal = UserPrincipal.create(user);
        String accessToken = tokenProvider.generateAccessToken(principal);
        String rawRefreshToken = tokenProvider.generateRawRefreshToken();

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .tokenHash(tokenProvider.hashToken(rawRefreshToken))
                .expiresAt(LocalDateTime.now().plusDays(30))
                .build();
        refreshTokenRepository.save(refreshToken);

        // Phát sinh mã xác minh email và gửi tự động qua email STU
        boolean emailSent = false;
        String verificationMessage = "Chưa thể gửi email xác minh lúc này.";
        try {
            String verificationToken = tokenProvider.generateEmailVerificationToken(user.getId(), user.getEmail());
            EmailService.EmailDispatchResult dispatchResult =
                    emailService.sendVerificationEmail(user.getEmail(), user.getFullName(), verificationToken, requestOrigin);
            emailSent = dispatchResult.sent();
            verificationMessage = dispatchResult.message();
        } catch (Exception e) {
            log.warn("Không thể gửi email xác minh trong quá trình đăng ký cho {}: {}", user.getEmail(), e.getMessage());
            verificationMessage = "Không thể gửi email xác minh lúc này: " + e.getMessage();
        }

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(rawRefreshToken)
                .expiresIn(tokenProvider.getExpirationMs() / 1000)
                .user(mapToProfileResponse(user))
                .verificationEmailSent(emailSent)
                .verificationMessage(verificationMessage)
                .build();
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getEmailOrStudentCode().trim(),
                            request.getPassword()
                    )
            );

            UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
            User user = userRepository.findById(principal.getId())
                    .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

            if (user.getAccountStatus() == AccountStatus.SUSPENDED || user.getAccountStatus() == AccountStatus.LOCKED) {
                throw new AppException(ErrorCode.ACCOUNT_SUSPENDED);
            }

            String accessToken = tokenProvider.generateAccessToken(principal);
            String rawRefreshToken = tokenProvider.generateRawRefreshToken();

            refreshTokenRepository.revokeAllUserTokens(user.getId());
            userRepository.touchLastActive(user.getId(), LocalDateTime.now());

            RefreshToken refreshToken = RefreshToken.builder()
                    .user(user)
                    .tokenHash(tokenProvider.hashToken(rawRefreshToken))
                    .expiresAt(LocalDateTime.now().plusDays(30))
                    .build();
            refreshTokenRepository.save(refreshToken);

            return AuthResponse.builder()
                    .accessToken(accessToken)
                    .refreshToken(rawRefreshToken)
                    .expiresIn(tokenProvider.getExpirationMs() / 1000)
                    .user(mapToProfileResponse(user))
                    .build();
        } catch (BadCredentialsException e) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS);
        } catch (LockedException e) {
            log.warn("Login rejected: account is locked or suspended for user: {}", request.getEmailOrStudentCode());
            throw new AppException(ErrorCode.ACCOUNT_LOCKED, "User account is locked or suspended");
        } catch (DisabledException e) {
            log.warn("Login rejected: account is disabled for user: {}", request.getEmailOrStudentCode());
            throw new AppException(ErrorCode.ACCOUNT_DISABLED, "User account is disabled");
        }
    }

    @Transactional
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        String tokenHash = tokenProvider.hashToken(request.getRefreshToken());
        RefreshToken storedToken = refreshTokenRepository.findByTokenHashAndRevokedAtIsNull(tokenHash)
                .orElseThrow(() -> new AppException(ErrorCode.REFRESH_TOKEN_NOT_FOUND));

        if (storedToken.isExpired()) {
            storedToken.setRevokedAt(LocalDateTime.now());
            refreshTokenRepository.save(storedToken);
            throw new AppException(ErrorCode.TOKEN_EXPIRED);
        }

        User user = storedToken.getUser();
        if (user.getAccountStatus() != AccountStatus.ACTIVE) {
            throw new AppException(ErrorCode.ACCOUNT_SUSPENDED);
        }

        userRepository.touchLastActive(user.getId(), LocalDateTime.now());

        // Token rotation: revoke current token
        storedToken.setRevokedAt(LocalDateTime.now());
        refreshTokenRepository.save(storedToken);

        UserPrincipal principal = UserPrincipal.create(user);
        String newAccessToken = tokenProvider.generateAccessToken(principal);
        String newRawRefreshToken = tokenProvider.generateRawRefreshToken();

        RefreshToken newRefreshToken = RefreshToken.builder()
                .user(user)
                .tokenHash(tokenProvider.hashToken(newRawRefreshToken))
                .expiresAt(LocalDateTime.now().plusDays(30))
                .build();
        refreshTokenRepository.save(newRefreshToken);

        return AuthResponse.builder()
                .accessToken(newAccessToken)
                .refreshToken(newRawRefreshToken)
                .expiresIn(tokenProvider.getExpirationMs() / 1000)
                .user(mapToProfileResponse(user))
                .build();
    }

    @Transactional
    public void logout(Long userId) {
        refreshTokenRepository.revokeAllUserTokens(userId);
    }

    @Transactional
    public String forgotPassword(ForgotPasswordRequest request, String requestOrigin) {
        Optional<User> userOpt = userRepository.findByEmail(request.getEmail().trim().toLowerCase());
        if (userOpt.isEmpty()) {
            log.info("Password reset requested for non-existent email: {}", request.getEmail());
            return null;
        }

        User user = userOpt.get();
        if (user.getAccountStatus() != AccountStatus.ACTIVE) {
            log.info("Password reset requested for non-active user: {}", user.getEmail());
            return null;
        }

        // Rate limiting check: reject if a reset token was requested within the last 2 minutes
        Optional<PasswordResetToken> recentTokenOpt = passwordResetTokenRepository
                .findTopByUserIdAndUsedAtIsNullOrderByCreatedAtDesc(user.getId());
        if (recentTokenOpt.isPresent() && recentTokenOpt.get().getCreatedAt().isAfter(LocalDateTime.now().minusMinutes(2))) {
            log.warn("Rate limit: Password reset requested too soon for user: {}", user.getEmail());
            return null;
        }

        String rawToken = tokenProvider.generateRawRefreshToken();
        PasswordResetToken resetToken = PasswordResetToken.builder()
                .user(user)
                .tokenHash(tokenProvider.hashToken(rawToken))
                .expiresAt(LocalDateTime.now().plusHours(1))
                .build();

        passwordResetTokenRepository.save(resetToken);
        EmailService.EmailDispatchResult dispatch =
                emailService.sendPasswordResetEmail(user.getEmail(), user.getFullName(), rawToken, requestOrigin);
        if (!dispatch.sent()) {
            // Do not leave a live token or apply the resend cooldown when no email was delivered.
            resetToken.setUsedAt(LocalDateTime.now());
            passwordResetTokenRepository.save(resetToken);
            log.warn("Password reset email could not be delivered for user ID {}", user.getId());
        }
        return rawToken;
    }

    public String forgotPassword(ForgotPasswordRequest request) {
        return forgotPassword(request, null);
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        String tokenHash = tokenProvider.hashToken(request.getToken());
        PasswordResetToken resetToken = passwordResetTokenRepository.findByTokenHashAndUsedAtIsNull(tokenHash)
                .orElseThrow(() -> new AppException(ErrorCode.INVALID_RESET_TOKEN));

        if (resetToken.isExpired()) {
            throw new AppException(ErrorCode.INVALID_RESET_TOKEN);
        }

        User user = resetToken.getUser();
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        resetToken.setUsedAt(LocalDateTime.now());
        passwordResetTokenRepository.save(resetToken);

        // Invalidate all existing refresh tokens
        refreshTokenRepository.revokeAllUserTokens(user.getId());
    }

    @Transactional
    public void changePassword(Long userId, com.stu.marketplace.identity.dto.request.ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

        if (!passwordEncoder.matches(request.getOldPassword(), user.getPasswordHash())) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS, "Mật khẩu hiện tại không chính xác");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);

        log.info("Password changed successfully for user ID: {}", userId);
    }

    @Transactional
    public UserProfileResponse verifyEmail(String token) {
        if (!tokenProvider.validateEmailVerificationToken(token)) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS, "Mã xác minh email không hợp lệ hoặc đã hết hạn.");
        }

        Long userId = tokenProvider.getUserIdFromToken(token);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

        user.setVerificationStatus(VerificationStatus.VERIFIED);
        user.setVerifiedAt(LocalDateTime.now());
        user = userRepository.save(user);

        log.info("Xác minh email thành công cho tài khoản ID {}: {}", user.getId(), user.getEmail());
        return mapToProfileResponse(user);
    }

    @Transactional
    public void resendVerification(String email) {
        resendVerification(email, null);
    }

    @Transactional
    public java.util.Map<String, Object> resendVerification(String email, String requestOrigin) {
        if (!StringUtils.hasText(email)) {
            return java.util.Map.of("sent", false, "alreadyVerified", false, "message", "Vui lòng cung cấp địa chỉ email.");
        }

        Optional<User> userOpt = userRepository.findByEmail(email.trim().toLowerCase());
        if (userOpt.isEmpty()) {
            return java.util.Map.of(
                    "sent", false,
                    "alreadyVerified", false,
                    "message", "Nếu tài khoản tồn tại, hệ thống sẽ gửi email xác minh."
            );
        }

        User user = userOpt.get();
        if (user.getVerificationStatus() == VerificationStatus.VERIFIED) {
            return java.util.Map.of(
                    "sent", false,
                    "alreadyVerified", true,
                    "message", "Tài khoản này đã được xác minh email trước đó."
            );
        }

        String verificationToken = tokenProvider.generateEmailVerificationToken(user.getId(), user.getEmail());
        EmailService.EmailDispatchResult result =
                emailService.sendVerificationEmail(user.getEmail(), user.getFullName(), verificationToken, requestOrigin);

        return java.util.Map.of(
                "sent", result.sent(),
                "alreadyVerified", false,
                "message", result.message()
        );
    }

    public UserProfileResponse mapToProfileResponse(User user) {
        Set<String> roles = user.getRoles().stream()
                .map(Role::getCode)
                .collect(Collectors.toSet());

        return UserProfileResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .studentCode(user.getStudentCode())
                .fullName(user.getFullName())
                .phone(user.getPhone())
                .avatarUrl(user.getAvatarUrl())
                .citizenId(user.getCitizenId())
                .birthDate(user.getBirthDate())
                .permanentAddress(user.getPermanentAddress())
                .verificationStatus(user.getVerificationStatus())
                .accountStatus(user.getAccountStatus())
                .verifiedAt(user.getVerifiedAt())
                .createdAt(user.getCreatedAt())
                .roles(roles)
                .build();
    }
}
