package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.dto.request.DeactivateAccountRequest;
import com.stu.marketplace.identity.dto.request.UpdateProfileRequest;
import com.stu.marketplace.identity.client.GeoIpClient;
import com.stu.marketplace.identity.dto.response.SessionResponse;
import com.stu.marketplace.identity.entity.*;
import com.stu.marketplace.identity.exception.FieldException;
import com.stu.marketplace.identity.repository.AccountAuditLogRepository;
import com.stu.marketplace.identity.repository.RefreshTokenRepository;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import com.stu.marketplace.identity.security.ClientInfo;
import jakarta.validation.Validation;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private AccountAuditLogRepository auditLogRepository;
    @Mock private AuthService authService;
    @Mock private GeoIpClient geoIpClient;
    @TempDir Path avatarDir;

    private AvatarService avatarService;
    private UserService userService;
    private User user;

    @BeforeEach
    void setUp() {
        avatarService = new AvatarService(avatarDir.toString());
        userService = new UserService(userRepository, authService, refreshTokenRepository, avatarService, passwordEncoder, auditLogRepository, geoIpClient);
        user = User.builder().id(1L).email("dh52001234@student.stu.edu.vn").studentCode("DH52001234").passwordHash("hash")
                .fullName("Nguyễn Minh Triết").phone("0901234567").avatarUrl("/api/v1/users/avatars/x.png")
                .accountStatus(AccountStatus.ACTIVE).verificationStatus(VerificationStatus.VERIFIED)
                .roles(new HashSet<>(Set.of(Role.builder().id(1L).code("STUDENT").name("SV").build())))
                .createdAt(LocalDateTime.now()).build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private UpdateProfileRequest.UpdateProfileRequestBuilder req() {
        return UpdateProfileRequest.builder();
    }

    private static String field(Runnable action) {
        return assertThrows(FieldException.class, action::run).getField();
    }

    @Test
    @DisplayName("UI prefs: stored as a JSON object per user, rejects non-objects and oversized data, tolerates bad stored JSON")
    void uiPrefs() throws Exception {
        com.fasterxml.jackson.databind.ObjectMapper json = new com.fasterxml.jackson.databind.ObjectMapper();
        assertNull(userService.getUiPrefs(1L, "admin"));
        userService.saveUiPrefs(1L, "admin", json.readTree("{\"theme\":\"dark\",\"hidden\":[\"billing\"]}"));
        assertEquals("dark", userService.getUiPrefs(1L, "admin").path("theme").asText());

        assertEquals(ErrorCode.BAD_REQUEST, assertThrows(AppException.class, () -> userService.saveUiPrefs(1L, "admin", json.readTree("[1]"))).getErrorCode());
        String big = "{\"x\":\"" + "a".repeat(UserService.UI_PREFS_MAX) + "\"}";
        assertThrows(AppException.class, () -> userService.saveUiPrefs(1L, "admin", json.readTree(big)));
        assertEquals("dark", userService.getUiPrefs(1L, "admin").path("theme").asText()); // lỗi thì giữ bản cũ

        user.setUiPrefs("{hỏng");
        assertNull(userService.getUiPrefs(1L, "admin"));
    }

    @Test
    @DisplayName("UI prefs per area: saving moderator keeps admin; legacy unsplit prefs read as admin; bad area rejected")
    void uiPrefsPerArea() throws Exception {
        com.fasterxml.jackson.databind.ObjectMapper json = new com.fasterxml.jackson.databind.ObjectMapper();
        user.setUiPrefs("{\"theme\":\"dark\",\"accent\":\"rose\"}"); // bản cũ, chưa tách
        assertEquals("rose", userService.getUiPrefs(1L, "admin").path("accent").asText());
        assertNull(userService.getUiPrefs(1L, "moderator"));

        userService.saveUiPrefs(1L, "moderator", json.readTree("{\"theme\":\"light\"}"));
        assertEquals("dark", userService.getUiPrefs(1L, "admin").path("theme").asText()); // không mất phần admin
        assertEquals("light", userService.getUiPrefs(1L, "moderator").path("theme").asText());

        userService.saveUiPrefs(1L, "admin", json.readTree("{\"theme\":\"system\"}"));
        assertEquals("light", userService.getUiPrefs(1L, "moderator").path("theme").asText());
        assertEquals("system", userService.getUiPrefs(1L, "admin").path("theme").asText());

        assertThrows(AppException.class, () -> userService.getUiPrefs(1L, "shop"));
        // Giới hạn tính cho cả hai phần cộng lại
        String half = "{\"x\":\"" + "a".repeat(UserService.UI_PREFS_MAX / 2) + "\"}";
        userService.saveUiPrefs(1L, "admin", json.readTree(half));
        assertThrows(AppException.class, () -> userService.saveUiPrefs(1L, "moderator", json.readTree(half)));
    }

    @Test
    @DisplayName("PATCH: null keeps the value, empty string clears bio/faculty")
    void updateProfile_patchRules() {
        user.setBio("cũ");
        userService.updateProfile(1L, req().fullName(null).bio("").faculty("").build());
        assertEquals("0901234567", user.getPhone());
        assertNull(user.getBio());
        assertEquals("Nguyễn Minh Triết", user.getFullName());

        userService.updateProfile(1L, req().fullName("  Trần An  ").faculty("Cơ khí").build());
        assertEquals("Trần An", user.getFullName());
        assertEquals("Cơ khí", user.getFaculty());
    }

    @Test
    @DisplayName("Server-side checks: name length, faculty list, bio 61 words")
    void updateProfile_validation() {
        assertEquals("fullName", field(() -> userService.updateProfile(1L, req().fullName(" A ").build())));
        assertEquals("faculty", field(() -> userService.updateProfile(1L, req().faculty("Khoa Bịa").build())));
        String words61 = String.join(" ", Collections.nCopies(61, "từ"));
        assertEquals("bio", field(() -> userService.updateProfile(1L, req().bio(words61).build())));
        userService.updateProfile(1L, req().bio(String.join(" ", Collections.nCopies(60, "từ"))).build());
    }

    @Test
    @DisplayName("Handle: bad format rejected by DTO, taken → 409, re-change within 60 days → 400 with the date")
    void updateProfile_handle() {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            for (String bad : List.of("Minh Triết", "-ab", "ab", "ab-", "a".repeat(31)))
                assertFalse(validator.validate(req().handle(bad).build()).isEmpty(), bad);
            assertTrue(validator.validate(req().handle("minh-triet").build()).isEmpty());
        }

        when(userRepository.existsByHandle("da-co")).thenReturn(true);
        FieldException taken = assertThrows(FieldException.class, () -> userService.updateProfile(1L, req().handle("da-co").build()));
        assertEquals(ErrorCode.CONFLICT, taken.getErrorCode());
        assertEquals("handle", taken.getField());

        userService.updateProfile(1L, req().handle("minh-triet").build()); // lần đầu đặt: được
        assertEquals("minh-triet", user.getHandle());
        assertNotNull(user.getHandleChangedAt());

        FieldException locked = assertThrows(FieldException.class, () -> userService.updateProfile(1L, req().handle("ten-moi").build()));
        assertEquals(ErrorCode.BAD_REQUEST, locked.getErrorCode());
        assertTrue(locked.getMessage().matches(".*\\d{2}/\\d{2}/\\d{4}.*"));
        userService.updateProfile(1L, req().handle("minh-triet").build()); // gửi lại tên cũ: không tính là đổi

        user.setHandleChangedAt(LocalDateTime.now().minusDays(61));
        userService.updateProfile(1L, req().handle("ten-moi").build());
        assertEquals("ten-moi", user.getHandle());
    }

    @Test
    @DisplayName("Avatar: real PNG stored and old file removed; fake PNG, >2MB and path traversal rejected")
    void avatar() throws Exception {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0};
        userService.uploadAvatar(1L, new MockMultipartFile("file", "a.png", "image/png", png));
        String first = user.getAvatarUrl();
        assertTrue(AvatarService.isStoredUrl(first));
        Path firstFile = avatarDir.resolve(first.substring(AvatarService.PUBLIC_PREFIX.length()));
        assertTrue(Files.exists(firstFile));

        userService.uploadAvatar(1L, new MockMultipartFile("file", "b.png", "image/png", png));
        assertFalse(Files.exists(firstFile)); // ảnh cũ của mình bị xoá

        assertEquals("avatar", field(() -> avatarService.store(new MockMultipartFile("file", "x.png", "image/png", "not an image".getBytes()))));
        assertEquals("avatar", field(() -> avatarService.store(new MockMultipartFile("file", "big.png", "image/png", new byte[(int) AvatarService.MAX_BYTES + 1]))));
        assertEquals(ErrorCode.NOT_FOUND, assertThrows(AppException.class, () -> avatarService.load("../x")).getErrorCode());
        assertEquals("webp", AvatarService.sniff("RIFF\0\0\0\0WEBPVP8 ".getBytes()));
        assertEquals("jpg", AvatarService.sniff(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0}));

        userService.removeAvatar(1L);
        assertNull(user.getAvatarUrl());
    }

    @Test
    @DisplayName("Sessions: one row per live session, current flagged, IP masked; other user's session → 404; others=true keeps current")
    void sessions() {
        when(refreshTokenRepository.findLiveTokens(eq(1L), any())).thenReturn(List.of(
                RefreshToken.builder().sessionId("a").deviceName("Windows 11").ipAddress("113.161.12.34").lastUsedAt(LocalDateTime.now())
                        .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36").build(),
                RefreshToken.builder().sessionId("b").ipAddress("10.0.0.2").lastUsedAt(LocalDateTime.now().minusHours(2))
                        .userAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1").build(),
                RefreshToken.builder().sessionId("b").build())); // hai token sống cùng phiên (refresh song song): vẫn một dòng

        when(geoIpClient.locate("113.161.12.34")).thenReturn("TP. Hồ Chí Minh, Việt Nam");
        List<SessionResponse> sessions = userService.listSessions(1L, "a");
        assertEquals(2, sessions.size());
        assertEquals(new SessionResponse("a", "Windows 11", "Chrome", "113.161.x.x", "TP. Hồ Chí Minh, Việt Nam", sessions.get(0).lastUsedAt(), true), sessions.get(0));
        assertEquals("iPhone", sessions.get(1).device());
        assertEquals("Safari", sessions.get(1).browser());
        assertFalse(sessions.get(1).current());

        when(refreshTokenRepository.revokeSession(1L, "cua-nguoi-khac")).thenReturn(0);
        assertEquals(ErrorCode.NOT_FOUND, assertThrows(AppException.class, () -> userService.revokeSession(1L, "cua-nguoi-khac")).getErrorCode());

        userService.revokeOtherSessions(1L, "a");
        verify(refreshTokenRepository).revokeOtherSessions(1L, "a");
        assertThrows(AppException.class, () -> userService.revokeOtherSessions(1L, null));
    }

    @Test
    @DisplayName("Deactivate: wrong password changes nothing; staff refused; success keeps every field and only flips status")
    void deactivate() {
        when(passwordEncoder.matches("right", "hash")).thenReturn(true);
        assertEquals("password", field(() -> userService.deactivate(1L, new DeactivateAccountRequest("wrong"))));
        verify(userRepository, never()).save(any());
        verify(refreshTokenRepository, never()).revokeAllUserTokens(anyLong());
        assertEquals(AccountStatus.ACTIVE, user.getAccountStatus());

        Map<String, Object> before = snapshot(user);
        userService.deactivate(1L, new DeactivateAccountRequest("right"));
        assertEquals(AccountStatus.DELETED, user.getAccountStatus());
        assertNotNull(user.getDeactivatedAt());
        assertEquals(before, snapshot(user)); // không xoá, không ẩn danh dữ liệu nào
        verify(userRepository, never()).delete(any());
        verify(refreshTokenRepository).revokeAllUserTokens(1L);
        verify(auditLogRepository).save(argThat(log -> "SELF_DEACTIVATE".equals(log.getActionType()) && log.getTargetUserId() == 1L));

        user.setAccountStatus(AccountStatus.ACTIVE);
        user.getRoles().add(Role.builder().id(2L).code("MODERATOR").name("KDV").build());
        assertEquals(ErrorCode.FORBIDDEN, assertThrows(AppException.class,
                () -> userService.deactivate(1L, new DeactivateAccountRequest("right"))).getErrorCode());
        assertEquals(AccountStatus.ACTIVE, user.getAccountStatus());
    }

    private static Map<String, Object> snapshot(User u) {
        Map<String, Object> m = new HashMap<>();
        m.put("email", u.getEmail());
        m.put("fullName", u.getFullName());
        m.put("phone", u.getPhone());
        m.put("avatarUrl", u.getAvatarUrl());
        m.put("studentCode", u.getStudentCode());
        m.put("passwordHash", u.getPasswordHash());
        m.put("bio", u.getBio());
        m.put("roles", Set.copyOf(u.getRoles()));
        return m;
    }

    @Test
    @DisplayName("Admin cannot lock/unlock a self-deactivated account")
    void adminToggleBlockedOnDeactivated() {
        user.setAccountStatus(AccountStatus.DELETED);
        AccountManagementService admin = new AccountManagementService(userRepository, mock(RoleRepository.class), auditLogRepository, passwordEncoder, authService);
        assertEquals(ErrorCode.BAD_REQUEST, assertThrows(AppException.class, () -> admin.toggleUserStatus(1L, null, null, false, null, 99L, "admin@stu.test")).getErrorCode());
        assertEquals(AccountStatus.DELETED, user.getAccountStatus());
    }

    @Test
    @DisplayName("Moderator can lock a student but not an admin or another moderator; admin can lock staff")
    void moderatorCannotLockStaff() {
        AccountManagementService service = new AccountManagementService(userRepository, mock(RoleRepository.class), auditLogRepository, passwordEncoder, authService);
        when(userRepository.save(any(User.class))).thenAnswer(call -> call.getArgument(0));
        User moderator = User.builder().id(50L).roles(Set.of(Role.builder().code("MODERATOR").build())).build();
        User admin = User.builder().id(60L).roles(Set.of(Role.builder().code("ADMIN").build())).build();
        when(userRepository.findById(50L)).thenReturn(Optional.of(moderator));
        when(userRepository.findById(60L)).thenReturn(Optional.of(admin));

        for (String role : new String[]{"ADMIN", "MODERATOR"}) {
            user.setRoles(Set.of(Role.builder().code(role).build()));
            for (Long actor : new Long[]{50L, null}) {
                assertEquals(ErrorCode.FORBIDDEN, assertThrows(AppException.class, () -> service.toggleUserStatus(1L, false, "x", false, null, actor, "m@stu.test")).getErrorCode());
            }
            assertEquals(AccountStatus.ACTIVE, user.getAccountStatus());
        }
        service.toggleUserStatus(1L, false, "x", false, null, 60L, "a@stu.test");
        assertEquals(AccountStatus.LOCKED, user.getAccountStatus());

        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setRoles(Set.of(Role.builder().code("STUDENT").build()));
        service.toggleUserStatus(1L, false, "x", false, null, 50L, "m@stu.test");
        assertEquals(AccountStatus.LOCKED, user.getAccountStatus());
        assertNull(user.getPermanentlyLockedAt()); // khoá thường: không bao giờ bị dọn
        service.toggleUserStatus(1L, false, "x", true, null, 60L, "a@stu.test");
        assertNotNull(user.getPermanentlyLockedAt());
        service.toggleUserStatus(1L, true, null, false, null, 60L, "a@stu.test");
        assertNull(user.getPermanentlyLockedAt());
        var logs = org.mockito.ArgumentCaptor.forClass(com.stu.marketplace.identity.entity.AccountAuditLog.class);
        verify(auditLogRepository, times(4)).save(logs.capture());
        assertEquals(java.util.List.of("ADMIN", "MODERATOR", "ADMIN", "ADMIN"), logs.getAllValues().stream().map(l -> l.getActorRole()).toList());
        assertTrue(logs.getAllValues().get(1).getDetails().startsWith("Kiểm duyệt viên m@stu.test"));
    }

    @Test
    @DisplayName("User agent → browser · device, IP masking")
    void clientInfo() {
        String edge = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0";
        assertEquals("Edge", ClientInfo.browser(edge));
        assertEquals("Chrome", ClientInfo.browser("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36"));
        assertEquals("Android", ClientInfo.device("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36"));
        assertEquals("Firefox", ClientInfo.browser("Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:121.0) Gecko/20100101 Firefox/121.0"));
        assertEquals("macOS", ClientInfo.device("Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:121.0) Gecko/20100101 Firefox/121.0"));
        assertEquals("Windows 11", ClientInfo.deviceName(edge, "\"\"", "\"15.0.0\""));
        assertEquals("Windows 10", ClientInfo.deviceName(edge, null, "\"10.0.0\""));
        assertEquals("Windows", ClientInfo.deviceName(edge, null, null));
        assertEquals("SM-S911B (Android)", ClientInfo.deviceName("Mozilla/5.0 (Linux; Android 10; K) Chrome/120.0", "\"SM-S911B\"", "\"14.0.0\""));
        assertEquals("Thiết bị không rõ", ClientInfo.device(null));
        assertEquals("2001:db8:x:x", ClientInfo.maskIp("2001:db8:85a3::8a2e:370:7334"));
        assertNull(ClientInfo.maskIp(null));
    }
}
