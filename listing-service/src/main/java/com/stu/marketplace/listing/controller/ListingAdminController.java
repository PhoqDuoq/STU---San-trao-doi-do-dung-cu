package com.stu.marketplace.listing.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.listing.dto.ListingStatsResponse;
import com.stu.marketplace.listing.dto.ModerationLogResponse;
import com.stu.marketplace.listing.dto.PagedResponse;
import com.stu.marketplace.listing.service.ListingStatsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/** Số liệu cho trang quản trị và kiểm duyệt. Quyền cũng được khai báo trong SecurityConfig. */
@RestController
@RequestMapping("/api/v1/listings/admin")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('ADMIN', 'MODERATOR')")
public class ListingAdminController {

    private final ListingStatsService statsService;

    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<ListingStatsResponse>> stats(@RequestParam(defaultValue = "14") int days) {
        return ResponseEntity.ok(ApiResponse.success(statsService.stats(days)));
    }

    @GetMapping("/moderation-logs")
    public ResponseEntity<ApiResponse<PagedResponse<ModerationLogResponse>>> moderationLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(ApiResponse.success(statsService.moderationLogs(page, size)));
    }
}
