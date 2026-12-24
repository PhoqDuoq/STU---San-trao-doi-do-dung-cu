package com.stu.marketplace.listing.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.listing.dto.*;
import com.stu.marketplace.listing.entity.ListingStatus;
import com.stu.marketplace.listing.security.UserPrincipal;
import com.stu.marketplace.listing.service.ListingService;
import com.stu.marketplace.listing.service.PriceCheckService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/listings")
@RequiredArgsConstructor
public class ListingController {

    private final ListingService listingService;
    private final PriceCheckService priceCheckService;

    @GetMapping
    public ResponseEntity<ApiResponse<PagedResponse<ListingResponse>>> searchListings(
            ListingFilterRequest filter,
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        boolean isStaff = userPrincipal != null && userPrincipal.getAuthorities() != null && userPrincipal.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_MODERATOR"));
        PagedResponse<ListingResponse> response = listingService.searchListings(
                filter != null ? filter : new ListingFilterRequest(),
                isStaff);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ListingDetailResponse>> getListingById(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        Long currentUserId = userPrincipal != null ? userPrincipal.getId() : null;
        boolean isModerator = userPrincipal != null && userPrincipal.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_MODERATOR"));

        ListingDetailResponse response = listingService.getListingById(id, currentUserId, isModerator);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    /** Khoảng giá hợp lý; cùng quyền xem như trang chi tiết tin. */
    @GetMapping("/{id}/price-check")
    public ResponseEntity<ApiResponse<PriceCheckResponse>> priceCheck(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        Long currentUserId = userPrincipal != null ? userPrincipal.getId() : null;
        boolean isModerator = userPrincipal != null && userPrincipal.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_MODERATOR"));
        ListingDetailResponse listing = listingService.getListingById(id, currentUserId, isModerator);
        Long categoryId = listing.getCategory() != null ? listing.getCategory().getId() : null;
        return ResponseEntity.ok(ApiResponse.success(priceCheckService.check(
                listing.getTitle(), categoryId, listing.getItemCondition(), listing.getConditionPercent(), listing.getPrice())));
    }

    @GetMapping("/my-listings")
    public ResponseEntity<ApiResponse<PagedResponse<ListingResponse>>> getMyListings(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) List<ListingStatus> status) {
        PagedResponse<ListingResponse> response = listingService.getMyListings(userPrincipal.getId(), page, size, status);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @GetMapping("/my-listings/counts")
    public ResponseEntity<ApiResponse<Map<ListingStatus, Long>>> getMyListingCounts(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        return ResponseEntity.ok(ApiResponse.success(listingService.countMyListings(userPrincipal.getId())));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteListing(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        listingService.deleteListing(id, userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success("Listing deleted successfully", null));
    }

    @GetMapping("/pending")
    @PreAuthorize("hasAnyRole('ADMIN', 'MODERATOR')")
    public ResponseEntity<ApiResponse<PagedResponse<ListingResponse>>> getPendingListings(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        PagedResponse<ListingResponse> response = listingService.getPendingListings(page, size);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ListingResponse>> createListing(
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody CreateListingRequest request) {
        ListingResponse response = listingService.createListing(userPrincipal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Listing created successfully", response));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ListingResponse>> updateListing(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody UpdateListingRequest request) {
        ListingResponse response = listingService.updateListing(id, userPrincipal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Listing updated successfully", response));
    }

    @PostMapping("/{id}/submit-review")
    public ResponseEntity<ApiResponse<ListingResponse>> submitForReview(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal) {
        ListingResponse response = listingService.submitForReview(id, userPrincipal.getId());
        return ResponseEntity.ok(ApiResponse.success("Listing submitted for review successfully", response));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<ApiResponse<ListingResponse>> updateSellerStatus(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody ListingStatusUpdateRequest request) {
        ListingResponse response = listingService.updateSellerStatus(id, userPrincipal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Listing status updated successfully", response));
    }

    @PatchMapping("/{id}/moderate")
    @PreAuthorize("hasAnyRole('ADMIN', 'MODERATOR')")
    public ResponseEntity<ApiResponse<ListingResponse>> moderateListing(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal userPrincipal,
            @Valid @RequestBody ListingStatusUpdateRequest request) {
        ListingResponse response = listingService.moderateListing(id, userPrincipal.getId(), request);
        return ResponseEntity.ok(ApiResponse.success("Listing moderated successfully", response));
    }

    @PatchMapping("/{id}/boost")
    @PreAuthorize("hasAnyRole('INTERNAL_SERVICE', 'ADMIN')")
    public ResponseEntity<ApiResponse<ListingResponse>> boostListing(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> request) {
        int durationDays = 3;
        if (request != null && request.containsKey("durationDays")) {
            Object val = request.get("durationDays");
            if (val instanceof Number) {
                durationDays = ((Number) val).intValue();
            }
        }
        ListingResponse response = listingService.boostListing(id, durationDays);
        return ResponseEntity.ok(ApiResponse.success("Listing boosted successfully", response));
    }

    /** Chỉ gọi nội bộ (identity-service) bằng X-Internal-Service-Key; người dùng thường, kể cả ADMIN, không gọi được. */
    @PostMapping("/internal/users/{userId}/hide-all")
    @PreAuthorize("hasRole('INTERNAL_SERVICE')")
    public ResponseEntity<ApiResponse<Map<String, Integer>>> hideAllBySeller(
            @PathVariable Long userId,
            @RequestParam(defaultValue = "Chủ tài khoản đã ngừng hoạt động") String reason) {
        return ResponseEntity.ok(ApiResponse.success(Map.of("hidden", listingService.hideAllBySeller(userId, reason))));
    }

    @PatchMapping("/{id}/sold-sync")
    @PreAuthorize("hasAnyRole('INTERNAL_SERVICE', 'ADMIN')")
    public ResponseEntity<ApiResponse<ListingResponse>> syncSoldStatus(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> request) {
        String reason = (request != null && request.containsKey("reason"))
                ? String.valueOf(request.get("reason"))
                : "Sold via transaction handover";
        ListingResponse response = listingService.syncListingSold(id, reason);
        return ResponseEntity.ok(ApiResponse.success("Listing marked as SOLD via transaction sync", response));
    }
}
