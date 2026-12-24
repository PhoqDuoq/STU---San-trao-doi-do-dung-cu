package com.stu.marketplace.interaction.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.interaction.dto.*;
import com.stu.marketplace.interaction.security.UserPrincipal;
import com.stu.marketplace.interaction.service.ActivityService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/interactions")
@RequiredArgsConstructor
public class ActivityController {

    private final ActivityService activityService;

    @PostMapping("/views")
    public ResponseEntity<ApiResponse<Void>> recordView(@AuthenticationPrincipal UserPrincipal principal, @Valid @RequestBody ViewRequest request) {
        activityService.recordView(principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("View recorded", null));
    }

    @GetMapping("/listing-stats")
    public ResponseEntity<ApiResponse<List<ListingStatsResponse>>> listingStats(@RequestParam List<Long> ids) {
        return ResponseEntity.ok(ApiResponse.success(activityService.listingStats(ids)));
    }

    @GetMapping("/views")
    public ResponseEntity<ApiResponse<List<ViewResponse>>> views(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(ApiResponse.success(activityService.views(principal.getId())));
    }

    @DeleteMapping("/views")
    public ResponseEntity<ApiResponse<Void>> clearViews(@AuthenticationPrincipal UserPrincipal principal) {
        activityService.clearViews(principal.getId());
        return ResponseEntity.ok(ApiResponse.success("View history cleared", null));
    }

    @GetMapping("/searches")
    public ResponseEntity<ApiResponse<List<SearchResponse>>> searches(@AuthenticationPrincipal UserPrincipal principal, @RequestParam String kind) {
        return ResponseEntity.ok(ApiResponse.success(activityService.searches(principal.getId(), kind)));
    }

    @PostMapping("/searches")
    public ResponseEntity<ApiResponse<SearchResponse>> addSearch(@AuthenticationPrincipal UserPrincipal principal, @Valid @RequestBody SearchRequest request) {
        return ResponseEntity.ok(ApiResponse.success(activityService.addSearch(principal.getId(), request)));
    }

    @DeleteMapping("/searches/{id}")
    public ResponseEntity<ApiResponse<Void>> removeSearch(@AuthenticationPrincipal UserPrincipal principal, @PathVariable Long id) {
        activityService.removeSearch(principal.getId(), id);
        return ResponseEntity.ok(ApiResponse.success("Search removed", null));
    }
}
