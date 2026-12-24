package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.dto.request.CreateModeratorRequest;
import com.stu.marketplace.identity.dto.response.AccountAuditLogResponse;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.entity.AccountAuditLog;
import com.stu.marketplace.identity.entity.AccountStatus;
import com.stu.marketplace.identity.entity.Role;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.entity.VerificationStatus;
import com.stu.marketplace.identity.repository.AccountAuditLogRepository;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/** Admin tạo kiểm duyệt viên, xem danh sách tài khoản, khoá/mở khoá; tự mở khoá tạm khi hết hạn. */
@Slf4j
@Service
@RequiredArgsConstructor
public class AccountManagementService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final AccountAuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;

    @Transactional
    public UserProfileResponse createModerator(CreateModeratorRequest request, Long adminId, String adminEmail) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new AppException(ErrorCode.USER_ALREADY_EXISTS, "Email đã được sử dụng trên hệ thống");
        }

        Role modRole = roleRepository.findByCode("MODERATOR")
                .orElseGet(() -> roleRepository.save(Role.builder()
                        .code("MODERATOR")
                        .name("Kiểm duyệt viên")
                        .build()));

        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName().trim())
                .phone(request.getPhone())
                .citizenId(request.getCitizenId())
                .birthDate(request.getBirthDate())
                .permanentAddress(request.getPermanentAddress().trim())
                .verificationStatus(VerificationStatus.VERIFIED)
                .accountStatus(AccountStatus.ACTIVE)
                .verifiedAt(LocalDateTime.now())
                .roles(Set.of(modRole))
                .build();

        user = userRepository.save(user);

        // Record audit log
        AccountAuditLog auditLog = AccountAuditLog.builder()
                .actorId(adminId)
                .actorEmail(adminEmail)
                .actorRole("ADMIN")
                .targetUserId(user.getId())
                .targetEmail(user.getEmail())
                .targetRole("MODERATOR")
                .actionType("CREATE_MODERATOR")
                // Không ghi CCCD, địa chỉ vào nhật ký: nhật ký được đọc rộng hơn hồ sơ.
                .details(String.format("Admin tạo tài khoản Moderator cho %s", user.getFullName()))
                .build();
        auditLogRepository.save(auditLog);

        log.info("Admin {} created Moderator account ID: {}, email: {}", adminEmail, user.getId(), user.getEmail());
        return adminProfile(user);
    }

    private UserProfileResponse adminProfile(User user) {
        UserProfileResponse profile = authService.mapToProfileResponse(user);
        profile.setCitizenId(user.getCitizenId());
        profile.setBirthDate(user.getBirthDate());
        profile.setPermanentAddress(user.getPermanentAddress());
        return profile;
    }

    @Transactional(readOnly = true)
    public List<AccountAuditLogResponse> getAccountAuditLogs() {
        return auditLogRepository.findTop50ByOrderByCreatedAtDesc().stream()
                .map(log -> AccountAuditLogResponse.builder()
                        .id(log.getId())
                        .actorId(log.getActorId())
                        .actorEmail(log.getActorEmail())
                        .actorRole(log.getActorRole())
                        .targetUserId(log.getTargetUserId())
                        .targetEmail(log.getTargetEmail())
                        .targetRole(log.getTargetRole())
                        .actionType(log.getActionType())
                        .details(log.getDetails())
                        .ipAddress(log.getIpAddress())
                        .createdAt(log.getCreatedAt())
                        .build())
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<UserProfileResponse> getStaffAccounts() {
        return userRepository.findAll().stream()
                .filter(u -> u.getRoles().stream().anyMatch(r -> "MODERATOR".equals(r.getCode()) || "ADMIN".equals(r.getCode())))
                .map(this::adminProfile)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<UserProfileResponse> getAllUserAccounts() {
        return userRepository.findAll().stream()
                .map(this::adminProfile)
                .collect(Collectors.toList());
    }

    /**
     * permanent: khoá vĩnh viễn, sau thời hạn CleanupService được xoá khỏi database.
     * days (1–90): khoá tạm, hết hạn thì {@link #releaseExpiredLocks()} tự mở. Không có cả hai = khoá không thời hạn.
     */
    @Transactional
    public UserProfileResponse toggleUserStatus(Long targetUserId, Boolean active, String reason, boolean permanent, Integer days, Long adminId, String adminEmail) {
        if (days != null && (days < 1 || days > 90)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Số ngày khoá tạm phải từ 1 đến 90.");
        }
        if (days != null && permanent) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Khoá vĩnh viễn không có số ngày.");
        }
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND, "Không tìm thấy người dùng"));

        if (adminId != null && adminId.equals(targetUserId)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Bạn không thể tự khóa tài khoản của chính mình");
        }
        // Kiểm duyệt viên chỉ khoá/mở được người dùng thường; tài khoản nhân sự thuộc quyền quản trị viên.
        boolean byAdmin = adminId != null && userRepository.findById(adminId).filter(actor -> hasRole(actor, "ADMIN")).isPresent();
        if (!byAdmin && (hasRole(user, "ADMIN") || hasRole(user, "MODERATOR"))) {
            throw new AppException(ErrorCode.FORBIDDEN, "Chỉ quản trị viên được khoá hoặc mở khoá tài khoản quản trị viên, kiểm duyệt viên");
        }
        // DELETED = chủ tài khoản tự ngừng hoạt động, khác với khoá vì vi phạm; không được "mở khoá" nhầm ở đây.
        if (user.getAccountStatus() == AccountStatus.DELETED) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Tài khoản do người dùng tự ngừng hoạt động, không khoá/mở khoá ở đây");
        }

        AccountStatus newStatus;
        if (active != null) {
            newStatus = active ? AccountStatus.ACTIVE : AccountStatus.LOCKED;
        } else {
            newStatus = (user.getAccountStatus() == AccountStatus.ACTIVE) ? AccountStatus.LOCKED : AccountStatus.ACTIVE;
        }

        user.setAccountStatus(newStatus);
        user.setPermanentlyLockedAt(newStatus == AccountStatus.LOCKED && permanent ? LocalDateTime.now() : null);
        user.setLockedUntil(newStatus == AccountStatus.LOCKED && days != null ? LocalDateTime.now().plusDays(days) : null);
        user = userRepository.save(user);

        // Record audit log
        String roleStr = user.getRoles().stream().map(Role::getCode).collect(Collectors.joining(","));
        String reasonSuffix = StringUtils.hasText(reason) ? " — Lý do: " + reason.trim() : "";
        AccountAuditLog auditLog = AccountAuditLog.builder()
                .actorId(adminId)
                .actorEmail(adminEmail)
                .actorRole(byAdmin ? "ADMIN" : "MODERATOR")
                .targetUserId(user.getId())
                .targetEmail(user.getEmail())
                .targetRole(roleStr.isEmpty() ? "STUDENT" : roleStr)
                .actionType(newStatus == AccountStatus.ACTIVE ? "UNLOCK_ACCOUNT" : "LOCK_ACCOUNT")
                .details(String.format("%s %s %s tài khoản %s (%s)%s",
                        byAdmin ? "Admin" : "Kiểm duyệt viên",
                        adminEmail,
                        newStatus == AccountStatus.ACTIVE ? "mở khóa (kích hoạt)" : permanent ? "khóa vĩnh viễn"
                                : days != null ? "khóa tạm " + days + " ngày" : "tắt hoạt động (khóa)",
                        user.getFullName(),
                        user.getEmail(),
                        reasonSuffix))
                .build();
        auditLogRepository.save(auditLog);

        log.info("Admin {} changed status of user {} to {}{}", adminEmail, user.getEmail(), newStatus, reasonSuffix);
        return authService.mapToProfileResponse(user);
    }

    /**
     * Mở các khoá tạm đã hết hạn. Chạy độc lập với dọn dẹp tự động (admin tắt dọn dẹp thì khoá tạm vẫn hết hạn).
     * Tin đã ẩn không tự hiện lại: người bán tự bật.
     */
    @Scheduled(initialDelay = 1, fixedDelay = 1, timeUnit = TimeUnit.MINUTES)
    @Transactional
    public int releaseExpiredLocks() {
        List<User> due = userRepository.findExpiredTemporaryLocks(LocalDateTime.now());
        for (User user : due) {
            user.setAccountStatus(AccountStatus.ACTIVE);
            user.setLockedUntil(null);
            userRepository.save(user);
            auditLogRepository.save(AccountAuditLog.builder()
                    .actorEmail("Hệ thống")
                    .actorRole("SYSTEM")
                    .targetUserId(user.getId())
                    .targetEmail(user.getEmail())
                    .targetRole(user.getRoles().stream().map(Role::getCode).collect(Collectors.joining(",")))
                    .actionType("LOCK_EXPIRED")
                    .details("Hết thời hạn khoá tạm, hệ thống tự mở khoá tài khoản " + user.getFullName())
                    .build());
            log.info("Temporary lock expired for user {}", user.getId());
        }
        return due.size();
    }

    private static boolean hasRole(User user, String code) {
        return user.getRoles().stream().anyMatch(role -> code.equals(role.getCode()));
    }
}
