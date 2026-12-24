package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.dto.request.ChangePasswordRequest;
import com.stu.marketplace.identity.dto.request.LoginRequest;
import com.stu.marketplace.identity.dto.request.RefreshTokenRequest;
import com.stu.marketplace.identity.dto.request.ResetPasswordRequest;
import com.stu.marketplace.identity.dto.request.SignupCompleteRequest;
import com.stu.marketplace.identity.dto.request.SignupVerifyRequest;
import com.stu.marketplace.identity.dto.response.AuthResponse;
import com.stu.marketplace.identity.entity.*;
import com.stu.marketplace.identity.exception.FieldException;
import com.stu.marketplace.identity.repository.RefreshTokenRepository;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.StudentDirectoryRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import com.stu.marketplace.identity.security.JwtTokenProvider;
import com.stu.marketplace.identity.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private OtpService otpService;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private JwtTokenProvider tokenProvider;

    @Mock
    private EmailService emailService;

    @Mock
    private StudentDirectoryRepository studentDirectoryRepository;

    @Mock
    private GoogleTokenVerifier googleTokenVerifier;

    @Spy
    private TransactionTemplate transaction = new TransactionTemplate(mock());

    @InjectMocks
    private AuthService authService;

    private User sampleUser;
    private Role studentRole;

    @BeforeEach
    void setUp() {
        studentRole = Role.builder().id(1L).code("STUDENT").name("Sinh viên STU").build();
        Set<Role> roles = new HashSet<>();
        roles.add(studentRole);

        sampleUser = User.builder()
                .id(1L)
                .email("student@stu.edu.vn")
                .passwordHash("hashed_password")
                .studentCode("DH52001234")
                .fullName("Nguyen Van A")
                .phone("0901234567")
                .verificationStatus(VerificationStatus.PENDING)
                .accountStatus(AccountStatus.ACTIVE)
                .roles(roles)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();
    }

    @Test
    @DisplayName("Signup takes name and student code from the directory, not the request, and is verified")
    void testCompleteSignup_UsesDirectory() {
        String email = "dh52001234@student.stu.edu.vn";
        when(tokenProvider.getSignupEmail("signup_token")).thenReturn(email);
        when(userRepository.findByEmail(email)).thenReturn(Optional.empty());
        when(studentDirectoryRepository.findById("DH52001234")).thenReturn(Optional.of(new StudentDirectoryEntry("DH52001234", "Nguyen Van A")));
        when(userRepository.existsByStudentCode("DH52001234")).thenReturn(false);
        when(roleRepository.findByCode("STUDENT")).thenReturn(Optional.of(studentRole));
        when(passwordEncoder.encode(anyString())).thenReturn("hashed_password");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> { User u = inv.getArgument(0); u.setId(5L); return u; });
        when(tokenProvider.generateAccessToken(any(UserPrincipal.class), any())).thenReturn("access_token_jwt");
        when(tokenProvider.generateRawRefreshToken()).thenReturn("raw_refresh_token");
        when(tokenProvider.hashToken(anyString())).thenReturn("hashed_refresh_token");

        AuthResponse response = authService.completeSignup(new SignupCompleteRequest("signup_token", "0901234567", "Password123!", java.time.LocalDate.of(2004, 5, 6), "079204001234", "180 Cao Lỗ, Quận 8", "Tên Giả"));

        assertEquals("access_token_jwt", response.getAccessToken());
        assertEquals("Nguyen Van A", response.getUser().getFullName());
        assertEquals("DH52001234", response.getUser().getStudentCode());
        assertEquals(VerificationStatus.VERIFIED, response.getUser().getVerificationStatus());
        verify(refreshTokenRepository).save(any(RefreshToken.class));

        org.mockito.ArgumentCaptor<User> saved = org.mockito.ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertEquals("079204001234", saved.getValue().getCitizenId());
        assertEquals("180 Cao Lỗ, Quận 8", saved.getValue().getPermanentAddress());
        assertEquals(java.time.LocalDate.of(2004, 5, 6), saved.getValue().getBirthDate());
        assertNull(response.getUser().getCitizenId(), "CCCD không được nằm trong phản hồi đăng nhập");
    }

    @Test
    @DisplayName("Signup is refused when the token is invalid, or the name is missing and the directory has none")
    void testCompleteSignup_BadTokenOrMissingName() {
        when(tokenProvider.getSignupEmail("bad")).thenReturn(null);
        assertEquals(ErrorCode.INVALID_RESET_TOKEN, assertThrows(AppException.class,
                () -> authService.completeSignup(new SignupCompleteRequest("bad", "0901234567", "Password123!", java.time.LocalDate.of(2004, 5, 6), "079204001234", "180 Cao Lỗ, Quận 8", null))).getErrorCode());

        when(tokenProvider.getSignupEmail("ok")).thenReturn("dh59999999@student.stu.edu.vn");
        when(studentDirectoryRepository.findById("DH59999999")).thenReturn(Optional.empty());
        assertEquals("fullName", assertThrows(FieldException.class,
                () -> authService.completeSignup(new SignupCompleteRequest("ok", "0901234567", "Password123!", java.time.LocalDate.of(2004, 5, 6), "079204001234", "180 Cao Lỗ, Quận 8", null))).getField());
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("A student missing from the directory signs up with the typed name; student code still comes from the email")
    void testCompleteSignup_NotInDirectory() {
        when(tokenProvider.getSignupEmail("ok")).thenReturn("dh59999999@student.stu.edu.vn");
        when(studentDirectoryRepository.findById("DH59999999")).thenReturn(Optional.empty());
        when(roleRepository.findByCode("STUDENT")).thenReturn(Optional.of(studentRole));
        when(userRepository.save(any(User.class))).thenReturn(sampleUser);
        authService.completeSignup(new SignupCompleteRequest("ok", "0901234567", "Password123!", java.time.LocalDate.of(2004, 5, 6), "079204001234", "180 Cao Lỗ", " Trần Thị Mới "));
        verify(userRepository).save(argThat(u -> u.getFullName().equals("Trần Thị Mới") && u.getStudentCode().equals("DH59999999")));
    }

    @Test
    @DisplayName("Signup code is not sent for an email that already has an account")
    void testStartSignup_DuplicateEmail() {
        when(userRepository.findByEmail("dh52001234@student.stu.edu.vn")).thenReturn(Optional.of(sampleUser));

        AppException ex = assertThrows(AppException.class, () -> authService.startSignup(" DH52001234@student.stu.edu.vn "));
        assertEquals(ErrorCode.USER_ALREADY_EXISTS, ex.getErrorCode());
        verifyNoInteractions(otpService);
    }

    @Test
    @DisplayName("Signup token is issued only for a correct code")
    void testVerifySignup() {
        String email = "dh52001234@student.stu.edu.vn";
        when(otpService.consume(email, EmailOtp.Purpose.SIGNUP, "123456")).thenReturn(true);
        when(tokenProvider.generateSignupToken(email)).thenReturn("signup_token");
        assertEquals("signup_token", authService.verifySignup(new SignupVerifyRequest(" DH52001234@student.stu.edu.vn ", "123456")));

        AppException ex = assertThrows(AppException.class, () -> authService.verifySignup(new SignupVerifyRequest(email, "000000")));
        assertEquals(ErrorCode.INVALID_RESET_TOKEN, ex.getErrorCode());
    }

    @Test
    @DisplayName("Password reset: wrong code changes nothing, correct code sets the password and ends every session")
    void testResetPassword() {
        ResetPasswordRequest request = new ResetPasswordRequest(" Student@stu.edu.vn", "123456", "NewPassword1");
        assertEquals(ErrorCode.INVALID_RESET_TOKEN, assertThrows(AppException.class, () -> authService.resetPassword(request)).getErrorCode());
        verifyNoInteractions(userRepository, refreshTokenRepository);

        when(otpService.consume("student@stu.edu.vn", EmailOtp.Purpose.RESET_PASSWORD, "123456")).thenReturn(true);
        when(userRepository.findByEmail("student@stu.edu.vn")).thenReturn(Optional.of(sampleUser));
        when(passwordEncoder.encode("NewPassword1")).thenReturn("new_hash");
        authService.resetPassword(request);
        assertEquals("new_hash", sampleUser.getPasswordHash());
        verify(refreshTokenRepository).revokeAllUserTokens(1L);
    }

    @Test
    @DisplayName("Google sign-in: existing active user gets tokens, new email gets a signup code, banned user is refused")
    void testGoogleLogin() {
        when(googleTokenVerifier.verifiedStudentEmail("g")).thenReturn("dh52001234@student.stu.edu.vn");
        when(userRepository.findByEmail("dh52001234@student.stu.edu.vn")).thenReturn(Optional.of(sampleUser));
        when(tokenProvider.generateAccessToken(any(UserPrincipal.class), any())).thenReturn("access_token_jwt");
        when(tokenProvider.generateRawRefreshToken()).thenReturn("raw_refresh_token");
        when(tokenProvider.hashToken(anyString())).thenReturn("hashed_refresh_token");
        assertEquals("access_token_jwt", authService.googleLogin("g").getAccessToken());

        sampleUser.setAccountStatus(AccountStatus.SUSPENDED);
        assertEquals(ErrorCode.ACCOUNT_SUSPENDED, assertThrows(AppException.class, () -> authService.googleLogin("g")).getErrorCode());

        when(userRepository.findByEmail("dh52001234@student.stu.edu.vn")).thenReturn(Optional.empty());
        when(otpService.send("dh52001234@student.stu.edu.vn", EmailOtp.Purpose.SIGNUP)).thenReturn(new EmailService.EmailDispatchResult(true, "sent"));
        AuthResponse pending = authService.googleLogin("g");
        assertNull(pending.getAccessToken());
        assertEquals("dh52001234@student.stu.edu.vn", pending.getSignupEmail());
    }

    @Test
    @DisplayName("Should successfully authenticate user and return tokens")
    void testLogin_Success() {
        LoginRequest request = LoginRequest.builder()
                .emailOrStudentCode("student@stu.edu.vn")
                .password("Password123!")
                .build();

        UserPrincipal principal = UserPrincipal.create(sampleUser);
        Authentication authentication = mock(Authentication.class);
        when(authentication.getPrincipal()).thenReturn(principal);

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(authentication);
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(tokenProvider.generateAccessToken(any(UserPrincipal.class), any())).thenReturn("access_token_jwt");
        when(tokenProvider.generateRawRefreshToken()).thenReturn("raw_refresh_token");
        when(tokenProvider.hashToken(anyString())).thenReturn("hashed_refresh_token");
        when(tokenProvider.getExpirationMs()).thenReturn(86400000L);

        AuthResponse response = authService.login(request);

        assertNotNull(response);
        assertEquals("access_token_jwt", response.getAccessToken());
        assertEquals("student@stu.edu.vn", response.getUser().getEmail());
        verify(refreshTokenRepository, never()).revokeAllUserTokens(anyLong()); // đăng nhập nơi khác không đá phiên cũ
        verify(refreshTokenRepository).save(argThat(t -> t.getSessionId() != null));
    }

    @Test
    @DisplayName("Login keeps at most 5 sessions: the 5th newest and older live sessions are revoked")
    void testLogin_CapsSessions() {
        LoginRequest request = LoginRequest.builder().emailOrStudentCode("student@stu.edu.vn").password("Password123!").build();
        Authentication authentication = mock(Authentication.class);
        when(authentication.getPrincipal()).thenReturn(UserPrincipal.create(sampleUser));
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(authentication);
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(tokenProvider.generateRawRefreshToken()).thenReturn("raw");
        when(tokenProvider.hashToken(anyString())).thenReturn("hash");
        java.util.List<RefreshToken> live = new java.util.ArrayList<>();
        for (int i = 0; i < 5; i++) live.add(RefreshToken.builder().id((long) i).sessionId("s" + i).build());
        when(refreshTokenRepository.findLiveTokens(eq(1L), any())).thenReturn(live);

        authService.login(request);

        for (int i = 0; i < 4; i++) assertNull(live.get(i).getRevokedAt());
        assertNotNull(live.get(4).getRevokedAt()); // 4 cũ + 1 mới = 5
    }

    @Test
    @DisplayName("Should throw AppException on invalid credentials")
    void testLogin_BadCredentials() {
        LoginRequest request = LoginRequest.builder()
                .emailOrStudentCode("student@stu.edu.vn")
                .password("WrongPassword")
                .build();

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        AppException ex = assertThrows(AppException.class, () -> authService.login(request));
        assertEquals(ErrorCode.INVALID_CREDENTIALS, ex.getErrorCode());
    }

    @Test
    @DisplayName("Admin-locked account: right password → ACCOUNT_SUSPENDED (not DEACTIVATED), wrong password → INVALID_CREDENTIALS")
    void testLogin_LockedAccount() {
        sampleUser.setAccountStatus(AccountStatus.LOCKED);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new LockedException("User account is locked"));
        when(userRepository.findByEmailOrStudentCode("locked@stu.edu.vn", "locked@stu.edu.vn")).thenReturn(Optional.of(sampleUser));
        when(passwordEncoder.matches("Password123!", "hashed_password")).thenReturn(true);

        AppException ex = assertThrows(AppException.class, () -> authService.login(new LoginRequest("locked@stu.edu.vn", "Password123!")));
        assertEquals(ErrorCode.ACCOUNT_SUSPENDED, ex.getErrorCode());
        ex = assertThrows(AppException.class, () -> authService.login(new LoginRequest("locked@stu.edu.vn", "wrong")));
        assertEquals(ErrorCode.INVALID_CREDENTIALS, ex.getErrorCode());
    }

    @Test
    @DisplayName("Deactivated account: right password → ACCOUNT_DEACTIVATED, wrong password → INVALID_CREDENTIALS (no email probing)")
    void testLogin_DeactivatedAccount() {
        sampleUser.setAccountStatus(AccountStatus.DELETED);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new DisabledException("User account is disabled"));
        when(userRepository.findByEmailOrStudentCode("student@stu.edu.vn", "student@stu.edu.vn")).thenReturn(Optional.of(sampleUser));
        when(passwordEncoder.matches("Password123!", "hashed_password")).thenReturn(true);

        AppException ex = assertThrows(AppException.class, () -> authService.login(new LoginRequest("student@stu.edu.vn", "Password123!")));
        assertEquals(ErrorCode.ACCOUNT_DEACTIVATED, ex.getErrorCode());
        ex = assertThrows(AppException.class, () -> authService.login(new LoginRequest("student@stu.edu.vn", "wrong")));
        assertEquals(ErrorCode.INVALID_CREDENTIALS, ex.getErrorCode());
        verify(refreshTokenRepository, never()).save(any());
    }

    @Test
    @DisplayName("Deactivated account: Google login and old refresh token are refused, signup with the same email gets its own message")
    void testDeactivated_GoogleRefreshSignup() {
        sampleUser.setAccountStatus(AccountStatus.DELETED);
        when(googleTokenVerifier.verifiedStudentEmail("g")).thenReturn("student@stu.edu.vn");
        when(userRepository.findByEmail("student@stu.edu.vn")).thenReturn(Optional.of(sampleUser));
        assertEquals(ErrorCode.ACCOUNT_DEACTIVATED, assertThrows(AppException.class, () -> authService.googleLogin("g")).getErrorCode());

        when(tokenProvider.hashToken("old")).thenReturn("old_hash");
        when(refreshTokenRepository.findByTokenHashAndRevokedAtIsNull("old_hash")).thenReturn(Optional.of(
                RefreshToken.builder().user(sampleUser).tokenHash("old_hash").expiresAt(LocalDateTime.now().plusDays(1)).build()));
        assertEquals(ErrorCode.ACCOUNT_DEACTIVATED, assertThrows(AppException.class,
                () -> authService.refreshToken(new RefreshTokenRequest("old"))).getErrorCode());

        AppException signup = assertThrows(AppException.class, () -> authService.startSignup("student@stu.edu.vn"));
        assertTrue(signup.getMessage().contains("đã ngừng hoạt động"));
        verifyNoInteractions(emailService);
    }

    @Test
    @DisplayName("Change password: wrong current → 400 on oldPassword, same as old → blocked, success revokes other sessions only")
    void testChangePassword() {
        when(userRepository.findById(1L)).thenReturn(Optional.of(sampleUser));
        when(passwordEncoder.matches("bad", "hashed_password")).thenReturn(false);
        com.stu.marketplace.identity.exception.FieldException wrong = assertThrows(com.stu.marketplace.identity.exception.FieldException.class,
                () -> authService.changePassword(1L, "sid-1", new ChangePasswordRequest("bad", "NewPass123")));
        assertEquals("oldPassword", wrong.getField());
        assertEquals(ErrorCode.BAD_REQUEST, wrong.getErrorCode());

        when(passwordEncoder.matches("Old12345", "hashed_password")).thenReturn(true);
        assertThrows(AppException.class, () -> authService.changePassword(1L, "sid-1", new ChangePasswordRequest("Old12345", "Old12345")));
        verify(refreshTokenRepository, never()).revokeOtherSessions(anyLong(), anyString());

        when(passwordEncoder.matches("NewPass123", "hashed_password")).thenReturn(false);
        when(passwordEncoder.encode("NewPass123")).thenReturn("new_hash");
        authService.changePassword(1L, "sid-1", new ChangePasswordRequest("Old12345", "NewPass123"));
        assertEquals("new_hash", sampleUser.getPasswordHash());
        verify(refreshTokenRepository).revokeOtherSessions(1L, "sid-1");
        verify(refreshTokenRepository, never()).revokeAllUserTokens(anyLong());
    }

    @Test
    @DisplayName("New password must have upper, lower case letters and a digit")
    void testChangePasswordRules() {
        try (var factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            assertFalse(validator.validate(new ChangePasswordRequest("x", "abcdef12")).isEmpty()); // thiếu chữ hoa
            assertFalse(validator.validate(new ChangePasswordRequest("x", "ABCDEF12")).isEmpty()); // thiếu chữ thường
            assertFalse(validator.validate(new ChangePasswordRequest("x", "Abcdefgh")).isEmpty()); // thiếu chữ số
            assertFalse(validator.validate(new ChangePasswordRequest("x", "Abc12")).isEmpty());   // quá ngắn
            assertTrue(validator.validate(new ChangePasswordRequest("x", "Abcdef12")).isEmpty());
        }
    }

    @Test
    @DisplayName("Should successfully refresh token with token rotation")
    void testRefreshToken_Success() {
        RefreshTokenRequest request = RefreshTokenRequest.builder()
                .refreshToken("valid_raw_token")
                .build();

        RefreshToken storedToken = RefreshToken.builder()
                .id(1L)
                .user(sampleUser)
                .tokenHash("hashed_token")
                .sessionId("sid-1")
                .expiresAt(LocalDateTime.now().plusDays(10))
                .build();

        when(tokenProvider.hashToken("valid_raw_token")).thenReturn("hashed_token");
        when(refreshTokenRepository.findByTokenHashAndRevokedAtIsNull("hashed_token"))
                .thenReturn(Optional.of(storedToken));
        when(tokenProvider.generateAccessToken(any(UserPrincipal.class), any())).thenReturn("new_access_token");
        when(tokenProvider.generateRawRefreshToken()).thenReturn("new_raw_refresh_token");
        when(tokenProvider.hashToken("new_raw_refresh_token")).thenReturn("new_hashed_token");
        when(tokenProvider.getExpirationMs()).thenReturn(86400000L);

        AuthResponse response = authService.refreshToken(request);

        assertNotNull(response);
        assertEquals("new_access_token", response.getAccessToken());
        assertNotNull(storedToken.getRevokedAt()); // token rotated
        verify(refreshTokenRepository).save(argThat(t -> "sid-1".equals(t.getSessionId()) && t != storedToken)); // cùng phiên qua lần xoay
        verify(refreshTokenRepository, times(2)).save(any(RefreshToken.class));
    }
}
