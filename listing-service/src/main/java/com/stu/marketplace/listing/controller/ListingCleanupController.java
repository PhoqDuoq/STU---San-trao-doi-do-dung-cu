package com.stu.marketplace.listing.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.listing.service.ListingCleanupService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

/** Chỉ identity-service gọi được, bằng X-Internal-Service-Key. */
@RestController
@RequestMapping("/api/v1/listings/internal")
@PreAuthorize("hasRole('INTERNAL_SERVICE')")
@RequiredArgsConstructor
public class ListingCleanupController {

    private final ListingCleanupService cleanupService;

    @GetMapping("/cleanup")
    public ApiResponse<List<ListingCleanupService.DueListing>> due(@RequestParam Set<Long> keepSellers) {
        return ApiResponse.success(cleanupService.due(keepSellers));
    }

    @PostMapping("/cleanup")
    public ApiResponse<Integer> purge(@RequestParam Set<Long> keepSellers) {
        return ApiResponse.success(cleanupService.purgeHidden(keepSellers));
    }

    @DeleteMapping("/users/{userId}/listings")
    public ApiResponse<Integer> purgeSeller(@PathVariable Long userId) {
        return ApiResponse.success(cleanupService.purgeSeller(userId));
    }
}
