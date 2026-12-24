package com.stu.marketplace.identity.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.identity.client.ListingCleanupClient;
import com.stu.marketplace.identity.entity.AccountStatus;
import com.stu.marketplace.identity.dto.request.CreateModeratorRequest;
import com.stu.marketplace.identity.dto.response.AccountAuditLogResponse;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.security.UserPrincipal;
import com.stu.marketplace.identity.service.AccountManagementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users/admin")
@RequiredArgsConstructor
public class AdminUserController {

    private final AccountManagementService accountManagementService;
    private final ListingCleanupClient listingCleanupClient;

    @PostMapping("/moderators")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<UserProfileResponse>> createModerator(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody CreateModeratorRequest request) {
        Long adminId = userPrincipal != null ? userPrincipal.getId() : null;
        String adminEmail = userPrincipal != null ? userPrincipal.getEmail() : "admin@stu.test";
        UserProfileResponse response = accountManagementService.createModerator(request, adminId, adminEmail);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo tài khoản Moderator thành công", response));
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<List<AccountAuditLogResponse>>> getAccountAuditLogs() {
        List<AccountAuditLogResponse> logs = accountManagementService.getAccountAuditLogs();
        return ResponseEntity.ok(ApiResponse.success(logs));
    }

    @GetMapping("/staff")
    @PreAuthorize("hasRole('ADMIN') or hasRole('MODERATOR')")
    public ResponseEntity<ApiResponse<List<UserProfileResponse>>> getStaffAccounts(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        List<UserProfileResponse> staff = accountManagementService.getStaffAccounts();
        return ResponseEntity.ok(ApiResponse.success(maskForNonAdmin(staff, userPrincipal)));
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN') or hasRole('MODERATOR')")
    public ResponseEntity<ApiResponse<List<UserProfileResponse>>> getAllUserAccounts(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        List<UserProfileResponse> users = accountManagementService.getAllUserAccounts();
        return ResponseEntity.ok(ApiResponse.success(maskForNonAdmin(users, userPrincipal)));
    }

    /** Kiểm duyệt viên không cần CCCD, ngày sinh, địa chỉ để xử lý vi phạm. */
    private static List<UserProfileResponse> maskForNonAdmin(List<UserProfileResponse> users, UserPrincipal caller) {
        boolean admin = caller != null && caller.getAuthorities().stream().anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        if (!admin) users.forEach(u -> { u.setCitizenId(null); u.setBirthDate(null); u.setPermanentAddress(null); });
        return users;
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN') or hasRole('MODERATOR')")
    public ResponseEntity<ApiResponse<UserProfileResponse>> toggleUserStatus(
            @PathVariable Long id,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String reason,
            @RequestParam(defaultValue = "false") boolean permanent,
            @RequestParam(required = false) Integer days,
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        Long adminId = userPrincipal != null ? userPrincipal.getId() : null;
        String adminEmail = userPrincipal != null ? userPrincipal.getEmail() : "admin@stu.test";
        UserProfileResponse response = accountManagementService.toggleUserStatus(id, active, reason, permanent, days, adminId, adminEmail);
        // shortcut: ẩn tin lỗi thì chỉ báo lại, chưa tự thử lại; dùng outbox khi cần.
        if (response.getAccountStatus() == AccountStatus.LOCKED && !listingCleanupClient.hideAllListings(id, "Tài khoản bị khoá")) {
            return ResponseEntity.ok(ApiResponse.success("Đã khoá tài khoản nhưng chưa ẩn được tin đăng. Hãy mở khoá rồi khoá lại sau.", response));
        }
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái tài khoản thành công", response));
    }
}
