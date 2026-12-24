package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.dto.request.*;
import com.stu.marketplace.identity.dto.response.AuthResponse;
import com.stu.marketplace.identity.dto.response.SignupProfileResponse;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.entity.*;
import com.stu.marketplace.identity.repository.RefreshTokenRepository;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.StudentDirectoryRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import com.stu.marketplace.identity.exception.FieldException;
import com.stu.marketplace.identity.security.ClientInfo;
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
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Đăng ký, đăng nhập và mật khẩu.
 * Đăng ký hai bước: startSignup (gửi liên kết tới email trường) → completeSignup (tạo tài khoản).
 * Mỗi lần đăng nhập là một phiên (sessionId); refresh token xoay vòng trong phiên đó.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider tokenProvider;
    private final EmailService emailService;
    private final OtpService otpService;
    private final StudentDirectoryRepository studentDirectoryRepository;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final TransactionTemplate transaction;

    /** Bước 1: gửi mã xác nhận tới email trường. Đăng ký bằng Google cũng đi qua đây. */
    public Map<String, Object> startSignup(String rawEmail) {
        String email = rawEmail.trim().toLowerCase();
        rejectExistingEmail(email);
        EmailService.EmailDispatchResult dispatch = otpService.send(email, EmailOtp.Purpose.SIGNUP);
        return Map.of("email", email, "sent", dispatch.sent(), "message", dispatch.message());
    }

    /** Bước 2: đổi mã đúng lấy token đăng ký (15 phút) để điền hồ sơ. */
    public String verifySignup(SignupVerifyRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        consumeOtp(email, EmailOtp.Purpose.SIGNUP, request.getCode());
        return tokenProvider.generateSignupToken(email);
    }

    private void consumeOtp(String email, EmailOtp.Purpose purpose, String code) {
        if (!otpService.consume(email, purpose, code)) {
            throw new AppException(ErrorCode.INVALID_RESET_TOKEN,
                    "Mã xác nhận không đúng hoặc đã hết hạn. Kiểm tra lại hoặc nhận mã mới.");
        }
    }

    /** Bước 3a: trả MSSV (từ email) và họ tên nếu danh bạ sinh viên có; fullName = null thì người dùng tự nhập. */
    public SignupProfileResponse signupProfile(String token) {
        String email = signupEmail(token);
        String studentCode = studentCodeOf(email);
        return new SignupProfileResponse(email, studentCode, directoryName(studentCode));
    }

    /** Bước 3b: tạo tài khoản. Email đã được chứng minh qua mã xác nhận nên tài khoản VERIFIED ngay. */
    @Transactional
    public AuthResponse completeSignup(SignupCompleteRequest request) {
        String email = signupEmail(request.getToken());
        rejectExistingEmail(email);
        String studentCode = studentCodeOf(email);
        if (userRepository.existsByStudentCode(studentCode)) {
            throw new AppException(ErrorCode.STUDENT_CODE_ALREADY_EXISTS);
        }
        // Tên trong danh bạ luôn thắng tên client gửi lên.
        String fullName = directoryName(studentCode);
        if (fullName == null) {
            if (!StringUtils.hasText(request.getFullName())) throw new FieldException("fullName", "Full name cannot be blank");
            fullName = request.getFullName().trim();
        }
        Role studentRole = roleRepository.findByCode("STUDENT")
                .orElseGet(() -> roleRepository.save(Role.builder().code("STUDENT").name("Sinh viên STU").build()));
        User user = userRepository.save(User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(fullName)
                .studentCode(studentCode)
                .phone(request.getPhone().trim())
                .birthDate(request.getBirthDate())
                .citizenId(request.getCitizenId())
                .permanentAddress(request.getPermanentAddress().trim())
                .verificationStatus(VerificationStatus.VERIFIED)
                .verifiedAt(LocalDateTime.now())
                .accountStatus(AccountStatus.ACTIVE)
                .roles(new HashSet<>(Collections.singletonList(studentRole)))
                .build());
        return issueTokens(user);
    }

    /** Đăng nhập Google: có tài khoản thì vào thẳng; chưa có thì gửi mã đăng ký (accessToken = null). */
    public AuthResponse googleLogin(String idToken) {
        String email = googleTokenVerifier.verifiedStudentEmail(idToken);
        Optional<User> existing = userRepository.findByEmail(email);
        if (existing.isEmpty()) {
            Map<String, Object> sent = startSignup(email);
            return AuthResponse.builder()
                    .signupEmail(email)
                    .verificationEmailSent((Boolean) sent.get("sent"))
                    .verificationMessage((String) sent.get("message"))
                    .build();
        }
        User user = existing.get();
        rejectInactive(user);
        return transaction.execute(tx -> issueTokens(user));
    }

    /** Email đã ngừng hoạt động vẫn thuộc tài khoản cũ (dữ liệu không xoá), nên báo riêng thay vì "đã tồn tại". */
    private void rejectExistingEmail(String email) {
        userRepository.findByEmail(email).ifPresent(user -> {
            throw new AppException(ErrorCode.USER_ALREADY_EXISTS, user.getAccountStatus() == AccountStatus.DELETED
                    ? "Email này thuộc một tài khoản đã ngừng hoạt động. Liên hệ hỗ trợ để mở lại."
                    : "Email này đã có tài khoản. Hãy đăng nhập.");
        });
    }

    /** Chỉ gọi sau khi mật khẩu/Google token đã đúng, để không dò được trạng thái của email. */
    private static void rejectInactive(User user) {
        if (user.getAccountStatus() == AccountStatus.DELETED) throw new AppException(ErrorCode.ACCOUNT_DEACTIVATED);
        if (user.getAccountStatus() != AccountStatus.ACTIVE) throw new AppException(ErrorCode.ACCOUNT_SUSPENDED);
    }

    private String signupEmail(String token) {
        String email = tokenProvider.getSignupEmail(token);
        if (email == null) {
            throw new AppException(ErrorCode.INVALID_RESET_TOKEN, "Phiên đăng ký đã hết hạn. Hãy nhận mã mới.");
        }
        return email;
    }

    // Email trường có dạng MSSV@student.stu.edu.vn nên MSSV = phần trước @.
    private static String studentCodeOf(String email) {
        return email.substring(0, email.indexOf('@')).toUpperCase();
    }

    private String directoryName(String studentCode) {
        return studentDirectoryRepository.findById(studentCode).map(StudentDirectoryEntry::getFullName).orElse(null);
    }

    // shortcut: giữ cứng tối đa 5 phiên mỗi người; đưa vào cấu hình nếu cần đổi theo vai trò.
    static final int MAX_SESSIONS = 5;

    /** Đăng nhập mới = phiên mới; chỉ thu hồi các phiên cũ vượt quá MAX_SESSIONS. */
    private AuthResponse issueTokens(User user) {
        List<RefreshToken> live = refreshTokenRepository.findLiveTokens(user.getId(), LocalDateTime.now());
        for (RefreshToken old : live.subList(Math.min(live.size(), MAX_SESSIONS - 1), live.size())) {
            old.setRevokedAt(LocalDateTime.now());
            refreshTokenRepository.save(old);
        }
        userRepository.touchLastActive(user.getId(), LocalDateTime.now());
        return rotate(user, UUID.randomUUID().toString());
    }

    /** Tạo refresh token mới cho phiên sessionId (giữ nguyên qua các lần refresh) kèm IP/trình duyệt hiện tại. */
    private AuthResponse rotate(User user, String sessionId) {
        String rawRefreshToken = tokenProvider.generateRawRefreshToken();
        LocalDateTime now = LocalDateTime.now();
        refreshTokenRepository.save(RefreshToken.builder()
                .user(user)
                .tokenHash(tokenProvider.hashToken(rawRefreshToken))
                .expiresAt(now.plusDays(30))
                .sessionId(sessionId)
                .userAgent(ClientInfo.userAgent())
                .deviceName(ClientInfo.deviceName())
                .ipAddress(ClientInfo.ip())
                .lastUsedAt(now)
                .build());
        return AuthResponse.builder()
                .accessToken(tokenProvider.generateAccessToken(UserPrincipal.create(user), sessionId))
                .refreshToken(rawRefreshToken)
                .expiresIn(tokenProvider.getExpirationMs() / 1000)
                .user(mapToProfileResponse(user))
                .build();
    }

    /** Không @Transactional: băm mật khẩu mất ~70ms, giữ kết nối DB suốt lúc đó thì đông người đăng nhập là nghẽn cả service. */
    public AuthResponse login(LoginRequest request) {
        try {
            Authentication authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getEmailOrStudentCode().trim(),
                            request.getPassword()
                    )
            );

            UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
            return transaction.execute(tx -> {
                User user = userRepository.findById(principal.getId())
                        .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));
                rejectInactive(user);
                return issueTokens(user);
            });
        } catch (BadCredentialsException e) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS);
        } catch (LockedException | DisabledException e) {
            // Spring kiểm tra trạng thái trước mật khẩu; tự so mật khẩu để sai mật khẩu vẫn chỉ báo "sai thông tin".
            String id = request.getEmailOrStudentCode().trim();
            User user = userRepository.findByEmailOrStudentCode(id, id)
                    .filter(u -> passwordEncoder.matches(request.getPassword(), u.getPasswordHash()))
                    .orElseThrow(() -> new AppException(ErrorCode.INVALID_CREDENTIALS));
            log.warn("Login rejected: account {} is {}", user.getId(), user.getAccountStatus());
            rejectInactive(user);
            throw new AppException(ErrorCode.ACCOUNT_SUSPENDED);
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
        rejectInactive(user);

        userRepository.touchLastActive(user.getId(), LocalDateTime.now());

        // Token rotation: revoke current token
        storedToken.setRevokedAt(LocalDateTime.now());
        refreshTokenRepository.save(storedToken);

        // Token trước khi có cột session_id thì mở phiên mới.
        String sessionId = storedToken.getSessionId() != null ? storedToken.getSessionId() : UUID.randomUUID().toString();
        return rotate(user, sessionId);
    }

    /** Đăng xuất chỉ phiên hiện tại; các thiết bị khác vẫn đăng nhập. Token cũ không có sid thì thu hồi hết. */
    @Transactional
    public void logout(Long userId, String sessionId) {
        if (sessionId != null) refreshTokenRepository.revokeSession(userId, sessionId);
        else refreshTokenRepository.revokeAllUserTokens(userId);
    }

    /** Không báo cho người gọi biết email có tồn tại hay không. */
    public void forgotPassword(ForgotPasswordRequest request) {
        Optional<User> userOpt = userRepository.findByEmail(request.getEmail().trim().toLowerCase());
        if (userOpt.isEmpty() || userOpt.get().getAccountStatus() != AccountStatus.ACTIVE) {
            log.info("Password reset requested for unknown or non-active email: {}", request.getEmail());
            return;
        }
        User user = userOpt.get();
        if (!otpService.send(user.getEmail(), EmailOtp.Purpose.RESET_PASSWORD).sent()) {
            log.warn("Password reset code was not sent for user ID {}", user.getId());
        }
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        consumeOtp(email, EmailOtp.Purpose.RESET_PASSWORD, request.getCode());

        User user = userRepository.findByEmail(email).orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        // Invalidate all existing refresh tokens
        refreshTokenRepository.revokeAllUserTokens(user.getId());
    }

    @Transactional
    public void changePassword(Long userId, String currentSessionId, com.stu.marketplace.identity.dto.request.ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

        // 400 chứ không phải 401: 401 khiến client tưởng hết phiên và tự làm mới token.
        if (!passwordEncoder.matches(request.getOldPassword(), user.getPasswordHash())) {
            throw new FieldException("oldPassword", "Mật khẩu hiện tại không chính xác.");
        }
        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new FieldException("newPassword", "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);

        // Giữ phiên đang đổi mật khẩu, đăng xuất mọi thiết bị khác. Token cũ không có sid thì thu hồi hết.
        if (currentSessionId != null) refreshTokenRepository.revokeOtherSessions(userId, currentSessionId);
        else refreshTokenRepository.revokeAllUserTokens(userId);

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
    public Map<String, Object> resendVerification(String email, String requestOrigin) {
        if (!StringUtils.hasText(email)) {
            return Map.of("sent", false, "alreadyVerified", false, "message", "Vui lòng cung cấp địa chỉ email.");
        }

        Optional<User> userOpt = userRepository.findByEmail(email.trim().toLowerCase());
        if (userOpt.isEmpty()) {
            return Map.of(
                    "sent", false,
                    "alreadyVerified", false,
                    "message", "Nếu tài khoản tồn tại, hệ thống sẽ gửi email xác minh."
            );
        }

        User user = userOpt.get();
        if (user.getVerificationStatus() == VerificationStatus.VERIFIED) {
            return Map.of(
                    "sent", false,
                    "alreadyVerified", true,
                    "message", "Tài khoản này đã được xác minh email trước đó."
            );
        }

        String verificationToken = tokenProvider.generateEmailVerificationToken(user.getId(), user.getEmail());
        EmailService.EmailDispatchResult result =
                emailService.sendVerificationEmail(user.getEmail(), user.getFullName(), verificationToken, requestOrigin);

        return Map.of(
                "sent", result.sent(),
                "alreadyVerified", false,
                "message", result.message()
        );
    }

    /** Không kèm CCCD, ngày sinh, địa chỉ: giao diện lưu phản hồi này vào localStorage. */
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
                .faculty(user.getFaculty())
                .bio(user.getBio())
                .handle(user.getHandle())
                .handleChangedAt(user.getHandleChangedAt())
                .showPhone(user.isShowPhone())
                .verificationStatus(user.getVerificationStatus())
                .accountStatus(user.getAccountStatus())
                .lockedUntil(user.getLockedUntil())
                .verifiedAt(user.getVerifiedAt())
                .createdAt(user.getCreatedAt())
                .roles(roles)
                .build();
    }
}
