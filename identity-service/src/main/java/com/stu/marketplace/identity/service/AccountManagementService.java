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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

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

        LocalDate birthDate = null;
        if (StringUtils.hasText(request.getBirthDate())) {
            try {
                birthDate = LocalDate.parse(request.getBirthDate().trim());
            } catch (Exception e) {
                log.warn("Invalid birth date format: {}", request.getBirthDate());
            }
        }

        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName().trim())
                .phone(StringUtils.hasText(request.getPhone()) ? request.getPhone().trim() : null)
                .citizenId(request.getCitizenId() != null ? request.getCitizenId().trim() : null)
                .birthDate(birthDate)
                .permanentAddress(request.getPermanentAddress() != null ? request.getPermanentAddress().trim() : null)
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
                .details(String.format("Admin tạo tài khoản Moderator cho %s (CCCD: %s, Đ/c: %s)",
                        user.getFullName(),
                        user.getCitizenId() != null ? user.getCitizenId() : "N/A",
                        user.getPermanentAddress() != null ? user.getPermanentAddress() : "N/A"))
                .build();
        auditLogRepository.save(auditLog);

        log.info("Admin {} created Moderator account ID: {}, email: {}", adminEmail, user.getId(), user.getEmail());
        return authService.mapToProfileResponse(user);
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
                .map(authService::mapToProfileResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<UserProfileResponse> getAllUserAccounts() {
        return userRepository.findAll().stream()
                .map(authService::mapToProfileResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public UserProfileResponse toggleUserStatus(Long targetUserId, Boolean active, Long adminId, String adminEmail) {
        return toggleUserStatus(targetUserId, active, null, adminId, adminEmail);
    }

    @Transactional
    public UserProfileResponse toggleUserStatus(Long targetUserId, Boolean active, String reason, Long adminId, String adminEmail) {
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND, "Không tìm thấy người dùng"));

        if (adminId != null && adminId.equals(targetUserId)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Bạn không thể tự khóa tài khoản của chính mình");
        }

        AccountStatus newStatus;
        if (active != null) {
            newStatus = active ? AccountStatus.ACTIVE : AccountStatus.LOCKED;
        } else {
            newStatus = (user.getAccountStatus() == AccountStatus.ACTIVE) ? AccountStatus.LOCKED : AccountStatus.ACTIVE;
        }

        user.setAccountStatus(newStatus);
        user = userRepository.save(user);

        // Record audit log
        String roleStr = user.getRoles().stream().map(Role::getCode).collect(Collectors.joining(","));
        String reasonSuffix = StringUtils.hasText(reason) ? " — Lý do: " + reason.trim() : "";
        AccountAuditLog auditLog = AccountAuditLog.builder()
                .actorId(adminId)
                .actorEmail(adminEmail)
                .actorRole("ADMIN")
                .targetUserId(user.getId())
                .targetEmail(user.getEmail())
                .targetRole(roleStr.isEmpty() ? "STUDENT" : roleStr)
                .actionType(newStatus == AccountStatus.ACTIVE ? "UNLOCK_ACCOUNT" : "LOCK_ACCOUNT")
                .details(String.format("Admin %s %s tài khoản %s (%s)%s",
                        adminEmail,
                        newStatus == AccountStatus.ACTIVE ? "mở khóa (kích hoạt)" : "tắt hoạt động (khóa)",
                        user.getFullName(),
                        user.getEmail(),
                        reasonSuffix))
                .build();
        auditLogRepository.save(auditLog);

        log.info("Admin {} changed status of user {} to {}{}", adminEmail, user.getEmail(), newStatus, reasonSuffix);
        return authService.mapToProfileResponse(user);
    }
}
