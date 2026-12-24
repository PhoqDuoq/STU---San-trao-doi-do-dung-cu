package com.stu.marketplace.identity.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.identity.security.UserPrincipal;
import com.stu.marketplace.identity.service.CleanupService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users/admin/cleanup")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class CleanupController {

    private final CleanupService cleanupService;

    @GetMapping
    public ApiResponse<CleanupService.Preview> preview() {
        return ApiResponse.success(cleanupService.preview());
    }

    @PutMapping("/auto")
    public ApiResponse<Void> setAuto(@RequestParam boolean enabled, @RequestParam String cron, @AuthenticationPrincipal UserPrincipal admin) {
        cleanupService.setAuto(enabled, cron, admin.getId(), admin.getEmail());
        return ApiResponse.success(null);
    }

    @PostMapping
    public ApiResponse<CleanupService.Result> run(@AuthenticationPrincipal UserPrincipal admin) {
        return ApiResponse.success(cleanupService.run(admin.getId(), admin.getEmail()));
    }
}
