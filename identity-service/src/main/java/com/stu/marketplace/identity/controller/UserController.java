package com.stu.marketplace.identity.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.client.ListingCleanupClient;
import com.stu.marketplace.identity.dto.request.DeactivateAccountRequest;
import com.stu.marketplace.identity.dto.request.UpdateProfileRequest;
import com.stu.marketplace.identity.dto.response.PublicUserProfileResponse;
import com.stu.marketplace.identity.dto.response.SessionResponse;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.security.JwtAuthenticationFilter;
import com.stu.marketplace.identity.security.UserPrincipal;
import com.stu.marketplace.identity.service.AvatarService;
import com.stu.marketplace.identity.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final AvatarService avatarService;
    private final ListingCleanupClient listingCleanupClient;

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getCurrentUser(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        UserProfileResponse response = userService.getProfile(userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/me/heartbeat")
    public ResponseEntity<Void> heartbeat(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        userService.heartbeat(userPrincipal.getId());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateCurrentUser(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody UpdateProfileRequest request) {
        UserProfileResponse response = userService.updateProfile(userPrincipal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Đã lưu hồ sơ.", response));
    }

    @GetMapping("/me/ui-prefs")
    public ResponseEntity<ApiResponse<JsonNode>> getUiPrefs(@AuthenticationPrincipal UserPrincipal userPrincipal,
                                                            @RequestParam(defaultValue = "admin") String area) {
        return ResponseEntity.ok(ApiResponse.success(userService.getUiPrefs(userPrincipal.getId(), area)));
    }

    @PutMapping("/me/ui-prefs")
    public ResponseEntity<ApiResponse<JsonNode>> saveUiPrefs(@AuthenticationPrincipal UserPrincipal userPrincipal,
                                                             @RequestParam(defaultValue = "admin") String area, @RequestBody JsonNode prefs) {
        return ResponseEntity.ok(ApiResponse.success(userService.saveUiPrefs(userPrincipal.getId(), area, prefs)));
    }

    @GetMapping("/faculties")
    public ResponseEntity<ApiResponse<List<String>>> faculties() {
        return ResponseEntity.ok(ApiResponse.success(UserService.FACULTIES));
    }

    @PostMapping(value = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<UserProfileResponse>> uploadAvatar(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(ApiResponse.success("Đã đổi ảnh đại diện.", userService.uploadAvatar(userPrincipal.getId(), file)));
    }

    @DeleteMapping("/me/avatar")
    public ResponseEntity<ApiResponse<UserProfileResponse>> removeAvatar(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        return ResponseEntity.ok(ApiResponse.success("Đã xoá ảnh đại diện.", userService.removeAvatar(userPrincipal.getId())));
    }

    @GetMapping("/avatars/{name:.+}")
    public ResponseEntity<Resource> getAvatar(@PathVariable String name) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(AvatarService.contentType(name)))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                .body(avatarService.load(name));
    }

    @GetMapping("/me/sessions")
    public ResponseEntity<ApiResponse<List<SessionResponse>>> sessions(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestAttribute(value = JwtAuthenticationFilter.SESSION_ATTRIBUTE, required = false) String sessionId) {
        return ResponseEntity.ok(ApiResponse.success(userService.listSessions(userPrincipal.getId(), sessionId)));
    }

    @DeleteMapping("/me/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<Void>> revokeSession(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @PathVariable String sessionId) {
        userService.revokeSession(userPrincipal.getId(), sessionId);
        return ResponseEntity.ok(ApiResponse.success("Đã đăng xuất thiết bị.", null));
    }

    @DeleteMapping("/me/sessions")
    public ResponseEntity<ApiResponse<Void>> revokeOtherSessions(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestAttribute(value = JwtAuthenticationFilter.SESSION_ATTRIBUTE, required = false) String sessionId,
            @RequestParam(defaultValue = "false") boolean others) {
        if (!others) throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ hỗ trợ others=true.");
        userService.revokeOtherSessions(userPrincipal.getId(), sessionId);
        return ResponseEntity.ok(ApiResponse.success("Đã đăng xuất mọi thiết bị khác.", null));
    }

    /** Ngừng hoạt động (không xoá dữ liệu). Ẩn tin chạy sau khi transaction của deactivate đã commit. */
    @DeleteMapping("/me")
    public ResponseEntity<ApiResponse<Map<String, Boolean>>> deactivate(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody DeactivateAccountRequest request) {
        userService.deactivate(userPrincipal.getId(), request);
        // shortcut: lỗi ẩn tin không hoàn tác việc ngừng hoạt động và chưa có hàng đợi thử lại; dùng outbox khi cần.
        boolean hidden = listingCleanupClient.hideAllListings(userPrincipal.getId(), "Chủ tài khoản đã ngừng hoạt động");
        return ResponseEntity.ok(ApiResponse.success("Tài khoản đã ngừng hoạt động.", Map.of("cleanupPending", !hidden)));
    }

    @GetMapping("/by-handle/{handle}/public")
    public ResponseEntity<ApiResponse<PublicUserProfileResponse>> getPublicProfileByHandle(@PathVariable String handle) {
        return ResponseEntity.ok(ApiResponse.success(userService.getPublicProfileByHandle(handle)));
    }

    @GetMapping("/{id}/public")
    public ResponseEntity<ApiResponse<PublicUserProfileResponse>> getPublicUserProfile(@PathVariable Long id) {
        PublicUserProfileResponse response = userService.getPublicProfile(id);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getUserById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        Long currentUserId = userPrincipal != null ? userPrincipal.getId() : null;
        boolean isPrivileged = userPrincipal != null && userPrincipal.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_MODERATOR"));
        UserProfileResponse response = userService.getProfile(id, currentUserId, isPrivileged);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
