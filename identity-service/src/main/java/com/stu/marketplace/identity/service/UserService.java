package com.stu.marketplace.identity.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.dto.request.DeactivateAccountRequest;
import com.stu.marketplace.identity.dto.request.UpdateProfileRequest;
import com.stu.marketplace.identity.dto.response.PublicUserProfileResponse;
import com.stu.marketplace.identity.client.GeoIpClient;
import com.stu.marketplace.identity.dto.response.SessionResponse;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.entity.AccountAuditLog;
import com.stu.marketplace.identity.entity.AccountStatus;
import com.stu.marketplace.identity.entity.RefreshToken;
import com.stu.marketplace.identity.entity.Role;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.exception.FieldException;
import com.stu.marketplace.identity.repository.AccountAuditLogRepository;
import com.stu.marketplace.identity.repository.RefreshTokenRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import com.stu.marketplace.identity.security.ClientInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/** Hồ sơ cá nhân, ảnh đại diện, danh sách phiên đăng nhập, ngừng tài khoản và tuỳ biến giao diện của người dùng. */
@Service
@RequiredArgsConstructor
public class UserService {

    /** Danh sách khoa chỉ khai báo ở đây; frontend lấy qua GET /api/v1/users/faculties. */
    public static final List<String> FACULTIES = List.of(
            "Công nghệ Thông tin", "Điện – Điện tử", "Cơ khí", "Kỹ thuật Công trình",
            "Công nghệ Thực phẩm", "Quản trị Kinh doanh", "Thiết kế Công nghiệp");
    static final int HANDLE_LOCK_DAYS = 60;
    static final int BIO_MAX_WORDS = 60;

    private static final ObjectMapper JSON = new ObjectMapper();
    private final UserRepository userRepository;
    private final AuthService authService;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AvatarService avatarService;
    private final PasswordEncoder passwordEncoder;
    private final AccountAuditLogRepository auditLogRepository;
    private final GeoIpClient geoIpClient;

    /** Tín hiệu "đang online" từ trình duyệt, gọi mỗi phút khi tab đang mở. */
    @Transactional
    public void heartbeat(Long userId) {
        userRepository.touchLastActive(userId, LocalDateTime.now());
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long userId) {
        return authService.mapToProfileResponse(find(userId));
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(Long targetUserId, Long requestingUserId, boolean isPrivileged) {
        if (!isPrivileged && (requestingUserId == null || !requestingUserId.equals(targetUserId))) {
            throw new AppException(ErrorCode.FORBIDDEN);
        }
        return getProfile(targetUserId);
    }

    @Transactional(readOnly = true)
    public PublicUserProfileResponse getPublicProfile(Long userId) {
        return toPublic(find(userId));
    }

    @Transactional(readOnly = true)
    public PublicUserProfileResponse getPublicProfileByHandle(String handle) {
        return toPublic(userRepository.findByHandle(handle).orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND)));
    }

    /** Không bao giờ trả email, MSSV, CCCD, địa chỉ; số điện thoại chỉ khi chủ tài khoản cho phép và còn hoạt động. */
    private PublicUserProfileResponse toPublic(User user) {
        boolean active = user.getAccountStatus() == AccountStatus.ACTIVE;
        return PublicUserProfileResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .avatarUrl(user.getAvatarUrl())
                .faculty(user.getFaculty())
                .bio(user.getBio())
                .handle(user.getHandle())
                .phone(active && user.isShowPhone() ? user.getPhone() : null)
                .active(active)
                .verificationStatus(user.getVerificationStatus())
                .createdAt(user.getCreatedAt())
                .lastActiveAt(user.getLastActiveAt())
                .build();
    }

    /** PATCH: null giữ nguyên, chuỗi rỗng xoá (bio, faculty). */
    @Transactional
    public UserProfileResponse updateProfile(Long userId, UpdateProfileRequest request) {
        User user = find(userId);
        LocalDateTime now = LocalDateTime.now();

        if (request.getFullName() != null) {
            String name = request.getFullName().trim();
            if (name.length() < 2 || name.length() > 50) throw new FieldException("fullName", "Họ và tên cần từ 2 đến 50 ký tự.");
            user.setFullName(name);
        }
        if (request.getPhone() != null) {
            user.setPhone(request.getPhone());
        }
        if (request.getFaculty() != null) {
            String faculty = request.getFaculty().trim();
            if (!faculty.isEmpty() && !FACULTIES.contains(faculty)) throw new FieldException("faculty", "Khoa không có trong danh sách.");
            user.setFaculty(faculty.isEmpty() ? null : faculty);
        }
        if (request.getBio() != null) {
            String bio = request.getBio().trim();
            if (words(bio) > BIO_MAX_WORDS) throw new FieldException("bio", "Giới thiệu tối đa 60 từ.");
            user.setBio(bio.isEmpty() ? null : bio);
        }
        if (request.getHandle() != null && !request.getHandle().equals(user.getHandle())) {
            if (user.getHandleChangedAt() != null && now.isBefore(user.getHandleChangedAt().plusDays(HANDLE_LOCK_DAYS))) {
                String next = user.getHandleChangedAt().plusDays(HANDLE_LOCK_DAYS).format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
                throw new FieldException("handle", "Tên gợi nhớ chỉ đổi lại được từ ngày " + next + ".");
            }
            if (userRepository.existsByHandle(request.getHandle())) throw handleTaken();
            user.setHandle(request.getHandle());
            user.setHandleChangedAt(now);
        }
        if (request.getShowPhone() != null) {
            user.setShowPhone(request.getShowPhone());
        }

        try {
            user = userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            throw handleTaken(); // hai người cùng lấy một tên gợi nhớ cùng lúc: cột handle UNIQUE chặn người sau
        }
        return authService.mapToProfileResponse(user);
    }

    static int words(String text) {
        return text.isBlank() ? 0 : text.trim().split("\\s+").length;
    }

    private static FieldException handleTaken() {
        return new FieldException(ErrorCode.CONFLICT, "handle", "Tên gợi nhớ này đã có người dùng.");
    }

    @Transactional
    public UserProfileResponse uploadAvatar(Long userId, MultipartFile file) {
        User user = find(userId);
        String old = user.getAvatarUrl();
        user.setAvatarUrl(avatarService.store(file));
        user = userRepository.save(user);
        afterCommit(() -> avatarService.deleteIfStored(old));
        return authService.mapToProfileResponse(user);
    }

    @Transactional
    public UserProfileResponse removeAvatar(Long userId) {
        User user = find(userId);
        String old = user.getAvatarUrl();
        user.setAvatarUrl(null);
        user = userRepository.save(user);
        afterCommit(() -> avatarService.deleteIfStored(old));
        return authService.mapToProfileResponse(user);
    }

    /** Chỉ xoá file cũ khi DB đã ghi xong, để rollback không để user trỏ vào file đã mất. */
    private static void afterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    /** Mỗi phiên chưa thu hồi một dòng, mới nhất trước. Không bao giờ trả token hay hash. */
    @Transactional
    public List<SessionResponse> listSessions(Long userId, String currentSessionId) {
        Set<String> seen = new HashSet<>();
        return refreshTokenRepository.findLiveTokens(userId, LocalDateTime.now()).stream()
                .peek(token -> {
                    if (token.getSessionId() == null) { // token cấp trước khi có cột session_id
                        token.setSessionId(UUID.randomUUID().toString());
                        refreshTokenRepository.save(token);
                    }
                })
                .filter(token -> seen.add(token.getSessionId()))
                .toList().parallelStream() // tra vị trí song song: dịch vụ ngoài treo thì chỉ chờ một lần timeout
                .map(token -> toSession(token, currentSessionId))
                .toList();
    }

    private SessionResponse toSession(RefreshToken token, String currentSessionId) {
        String ua = token.getUserAgent();
        return new SessionResponse(token.getSessionId(), token.getDeviceName() != null ? token.getDeviceName() : ClientInfo.device(ua), ClientInfo.browser(ua),
                ClientInfo.maskIp(token.getIpAddress()), geoIpClient.locate(token.getIpAddress()),
                token.getLastUsedAt() != null ? token.getLastUsedAt() : token.getCreatedAt(),
                token.getSessionId().equals(currentSessionId));
    }

    @Transactional
    public void revokeSession(Long userId, String sessionId) {
        if (refreshTokenRepository.revokeSession(userId, sessionId) == 0) throw new AppException(ErrorCode.NOT_FOUND, "Không tìm thấy phiên đăng nhập.");
    }

    @Transactional
    public void revokeOtherSessions(Long userId, String currentSessionId) {
        if (currentSessionId == null) throw new AppException(ErrorCode.BAD_REQUEST, "Không xác định được phiên hiện tại. Hãy đăng nhập lại.");
        refreshTokenRepository.revokeOtherSessions(userId, currentSessionId);
    }

    /**
     * Chủ tài khoản tự ngừng hoạt động: không xoá, không ẩn danh dữ liệu nào; chỉ đổi trạng thái và thu hồi phiên.
     * Ẩn tin đăng do controller gọi sau khi transaction này commit.
     * shortcut: access token còn hạn (jwt.expiration-ms, mặc định 15 phút) vẫn qua được các service chỉ kiểm tra chữ ký JWT
     * (chat thì interaction-service đã hỏi identity nên bị chặn ngay); cần danh sách thu hồi dùng chung nếu muốn chặn tức thì mọi nơi.
     */
    @Transactional
    public void deactivate(Long userId, DeactivateAccountRequest request) {
        User user = find(userId);
        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new FieldException("password", "Mật khẩu không đúng.");
        }
        String roles = user.getRoles().stream().map(Role::getCode).collect(Collectors.joining(","));
        if (user.getRoles().stream().anyMatch(r -> "ADMIN".equals(r.getCode()) || "MODERATOR".equals(r.getCode()))) {
            throw new AppException(ErrorCode.FORBIDDEN, "Tài khoản quản trị hoặc kiểm duyệt không tự ngừng hoạt động được.");
        }

        user.setAccountStatus(AccountStatus.DELETED);
        user.setDeactivatedAt(LocalDateTime.now());
        userRepository.save(user);
        refreshTokenRepository.revokeAllUserTokens(userId);
        auditLogRepository.save(AccountAuditLog.builder()
                .actorId(userId)
                .actorEmail(user.getEmail())
                .actorRole(roles.isEmpty() ? "STUDENT" : roles)
                .targetUserId(userId)
                .targetEmail(user.getEmail())
                .targetRole(roles.isEmpty() ? "STUDENT" : roles)
                .actionType("SELF_DEACTIVATE")
                .details("Chủ tài khoản tự ngừng hoạt động")
                .ipAddress(ClientInfo.ip())
                .build());
    }

    static final int UI_PREFS_MAX = 2000;

    static final Set<String> UI_AREAS = Set.of("admin", "moderator");

    /** null nếu chưa lưu lần nào; dữ liệu hỏng trong DB cũng coi như chưa lưu. */
    @Transactional(readOnly = true)
    public JsonNode getUiPrefs(Long userId, String area) {
        JsonNode part = storedAreas(find(userId)).get(checkArea(area));
        return part == null || part.isNull() ? null : part;
    }

    /** Lưu { "admin": {...}, "moderator": {...} }; mỗi trang chỉ thay phần của mình. */
    @Transactional
    public JsonNode saveUiPrefs(Long userId, String area, JsonNode prefs) {
        if (prefs == null || !prefs.isObject()) throw new AppException(ErrorCode.BAD_REQUEST, "Tuỳ biến giao diện phải là một đối tượng JSON.");
        User user = find(userId);
        ObjectNode all = storedAreas(user);
        all.set(checkArea(area), prefs);
        String raw = all.toString();
        if (raw.length() > UI_PREFS_MAX) throw new AppException(ErrorCode.BAD_REQUEST, "Tuỳ biến giao diện quá lớn.");
        user.setUiPrefs(raw);
        userRepository.save(user);
        return prefs;
    }

    private static String checkArea(String area) {
        String a = area == null ? "admin" : area;
        if (!UI_AREAS.contains(a)) throw new AppException(ErrorCode.BAD_REQUEST, "area chỉ nhận admin hoặc moderator.");
        return a;
    }

    /** Bản cũ (chưa tách theo trang) được coi là của admin; dữ liệu hỏng coi như chưa lưu. */
    private static ObjectNode storedAreas(User user) {
        ObjectNode all = JSON.createObjectNode();
        if (user.getUiPrefs() == null) return all;
        try {
            JsonNode raw = JSON.readTree(user.getUiPrefs());
            if (raw == null || !raw.isObject()) return all;
            boolean split = false;
            for (String a : UI_AREAS) if (raw.has(a)) split = true;
            if (!split) { all.set("admin", raw); return all; }
            for (String a : UI_AREAS) if (raw.get(a) != null && raw.get(a).isObject()) all.set(a, raw.get(a));
        } catch (JsonProcessingException ex) {
            return all;
        }
        return all;
    }

    private User find(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));
    }
}
