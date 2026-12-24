package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.listing.dto.*;
import com.stu.marketplace.listing.entity.*;
import com.stu.marketplace.listing.repository.CategoryRepository;
import com.stu.marketplace.listing.repository.ListingRepository;
import com.stu.marketplace.listing.repository.ListingStatusHistoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.data.domain.PageImpl;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ListingServiceTest {

    @Mock
    private ListingRepository listingRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private ListingStatusHistoryRepository historyRepository;

    private CategoryService categoryService;
    private ListingService listingService;

    private Category sampleCategory;
    private Listing sampleListing;

    private final KeywordGuard keywordGuard = org.mockito.Mockito.mock(KeywordGuard.class);
    private final ListingFeeClient feeClient = mock(ListingFeeClient.class);

    @BeforeEach
    void setUp() {
        categoryService = new CategoryService(categoryRepository);
        listingService = new ListingService(listingRepository, categoryRepository, historyRepository, categoryService, keywordGuard, feeClient, mock(ListingMediaService.class));

        sampleCategory = Category.builder()
                .id(1L)
                .name("Giáo trình & Tài liệu")
                .slug("giao-trinh-tai-lieu")
                .isActive(true)
                .build();

        sampleListing = Listing.builder()
                .id(100L)
                .sellerId(10L)
                .category(sampleCategory)
                .title("Giáo trình Cấu trúc dữ liệu")
                .description("Sách dùng tốt cho sinh viên CNTT STU")
                .price(new BigDecimal("50000.00"))
                .itemCondition(ItemCondition.USED)
                .conditionPercent((byte) 90)
                .status(ListingStatus.DRAFT)
                .images(new ArrayList<>())
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();
    }

    @Test
    @DisplayName("Should create listing as DRAFT when submitForReview is false")
    void testCreateListing_Draft() {
        CreateListingRequest request = CreateListingRequest.builder()
                .categoryId(1L)
                .title("Giáo trình Cấu trúc dữ liệu")
                .description("Sách dùng tốt cho sinh viên CNTT STU")
                .price(new BigDecimal("50000.00"))
                .itemCondition(ItemCondition.USED)
                .conditionPercent(90)
                .submitForReview(false)
                .images(List.of(ListingImageDto.builder().storageKey("data:image/jpeg;base64,x").build()))
                .build();

        when(categoryRepository.findById(1L)).thenReturn(Optional.of(sampleCategory));
        when(listingRepository.save(any(Listing.class))).thenReturn(sampleListing);

        ListingResponse response = listingService.createListing(10L, request);

        assertNotNull(response);
        assertEquals(ListingStatus.DRAFT, response.getStatus());
        assertEquals("Giáo trình Cấu trúc dữ liệu", response.getTitle());
        verify(listingRepository).save(any(Listing.class));
        verify(historyRepository).save(any(ListingStatusHistory.class));
    }

    @Test
    @DisplayName("Should throw UNAUTHORIZED_LISTING_ACTION when updating another seller's listing")
    void testUpdateListing_Unauthorized() {
        UpdateListingRequest request = UpdateListingRequest.builder()
                .title("Updated Title")
                .build();

        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));

        AppException ex = assertThrows(AppException.class, () ->
                listingService.updateListing(100L, 999L, request)); // Current user 999 != Seller 10

        assertEquals(ErrorCode.UNAUTHORIZED_LISTING_ACTION, ex.getErrorCode());
        verify(listingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Should submit DRAFT listing for review")
    void testSubmitForReview_Success() {
        sampleListing.addImage(ListingImage.builder().storageKey("data:image/jpeg;base64,x").mimeType("image/jpeg").build());
        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));
        when(listingRepository.save(any(Listing.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ListingResponse response = listingService.submitForReview(100L, 10L);

        assertNotNull(response);
        assertEquals(ListingStatus.PENDING_REVIEW, response.getStatus());
        verify(historyRepository).save(any(ListingStatusHistory.class));
    }

    @Test
    @DisplayName("Listing without a photo cannot be created or submitted for review")
    void testImageRequired() {
        CreateListingRequest request = CreateListingRequest.builder()
                .categoryId(1L).title("Sách").description("Mô tả").price(BigDecimal.ONE)
                .itemCondition(ItemCondition.USED).submitForReview(false).build();
        assertThrows(AppException.class, () -> listingService.createListing(10L, request));

        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));
        assertThrows(AppException.class, () -> listingService.submitForReview(100L, 10L));
        verify(listingRepository, never()).save(any());
    }

    @Test
    @DisplayName("Seller cannot directly transition listing status to PUBLISHED")
    void testUpdateSellerStatus_CannotPublishDirectly() {
        ListingStatusUpdateRequest request = ListingStatusUpdateRequest.builder()
                .status(ListingStatus.PUBLISHED)
                .build();

        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));

        AppException ex = assertThrows(AppException.class, () ->
                listingService.updateSellerStatus(100L, 10L, request));

        assertEquals(ErrorCode.LISTING_STATUS_INVALID, ex.getErrorCode());
    }

    @Test
    @DisplayName("Moderator can approve PENDING_REVIEW listing to PUBLISHED")
    void testModerateListing_Approve() {
        sampleListing.setStatus(ListingStatus.PENDING_REVIEW);

        ListingStatusUpdateRequest request = ListingStatusUpdateRequest.builder()
                .status(ListingStatus.PUBLISHED)
                .reason("Listing satisfies community guidelines")
                .build();

        when(listingRepository.findForModeration(100L)).thenReturn(Optional.of(sampleListing));
        when(listingRepository.save(any(Listing.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ListingResponse response = listingService.moderateListing(100L, 999L, request); // Moderator 999

        assertNotNull(response);
        assertEquals(ListingStatus.PUBLISHED, response.getStatus());
        assertNotNull(response.getPublishedAt());
        verify(historyRepository).save(any(ListingStatusHistory.class));
    }

    @Test
    @DisplayName("Moderation transitions: publish only from PENDING_REVIEW, reject from pending/published/hidden, others 409")
    void testModerateListing_Transitions() {
        when(listingRepository.findForModeration(100L)).thenReturn(Optional.of(sampleListing));
        when(listingRepository.save(any(Listing.class))).thenAnswer(invocation -> invocation.getArgument(0));
        ListingStatusUpdateRequest publish = ListingStatusUpdateRequest.builder().status(ListingStatus.PUBLISHED).build();
        ListingStatusUpdateRequest reject = ListingStatusUpdateRequest.builder().status(ListingStatus.REJECTED).reason("Hàng cấm").build();

        for (ListingStatus from : ListingStatus.values()) {
            if (from == ListingStatus.PENDING_REVIEW) continue;
            sampleListing.setStatus(from);
            AppException ex = assertThrows(AppException.class, () -> listingService.moderateListing(100L, 9L, publish), from.name());
            assertEquals(ErrorCode.CONFLICT, ex.getErrorCode());
        }
        for (ListingStatus from : List.of(ListingStatus.SOLD, ListingStatus.DRAFT, ListingStatus.PENDING_PAYMENT, ListingStatus.REMOVED)) {
            sampleListing.setStatus(from);
            AppException ex = assertThrows(AppException.class, () -> listingService.moderateListing(100L, 9L, reject), from.name());
            assertEquals(ErrorCode.CONFLICT, ex.getErrorCode());
        }
        verify(historyRepository, never()).save(any());
        verify(listingRepository, never()).save(any());

        for (ListingStatus from : List.of(ListingStatus.PENDING_REVIEW, ListingStatus.PUBLISHED, ListingStatus.HIDDEN)) {
            sampleListing.setStatus(from);
            assertEquals(ListingStatus.REJECTED, listingService.moderateListing(100L, 9L, reject).getStatus());
        }
        verify(historyRepository, times(3)).save(any(ListingStatusHistory.class));

        // Gỡ lại tin đã gỡ (ReportService gọi lần nữa): thành công, không ghi thêm lịch sử.
        assertEquals(ListingStatus.REJECTED, listingService.moderateListing(100L, 9L, reject).getStatus());
        verify(historyRepository, times(3)).save(any(ListingStatusHistory.class));
    }

    @Test
    @DisplayName("Should activate priority boost and update listing timestamp")
    void testBoostListing_Success() {
        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));
        when(listingRepository.save(any(Listing.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ListingResponse response = listingService.boostListing(100L, 7);

        assertNotNull(response);
        assertEquals(sampleListing.getId(), response.getId());
        assertTrue(response.isBoosted());
        assertTrue(sampleListing.getBoostedUntil().isAfter(LocalDateTime.now().plusDays(6)));
        verify(listingRepository).save(any(Listing.class));
        verify(historyRepository).save(any(ListingStatusHistory.class));
    }

    @Test
    @DisplayName("Should synchronize listing status to SOLD via internal service call")
    void testSyncListingSold_Success() {
        sampleListing.setStatus(ListingStatus.PUBLISHED);
        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));
        when(listingRepository.save(any(Listing.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ListingResponse response = listingService.syncListingSold(100L, "Sold via transaction handover");

        assertNotNull(response);
        assertEquals(ListingStatus.SOLD, response.getStatus());
        assertNotNull(response.getSoldAt());
        verify(listingRepository).save(any(Listing.class));
        verify(historyRepository).save(argThat(h -> "SOLD".equals(h.getToStatus())));
    }

    @Test
    @DisplayName("my-listings filters by status and fills the latest rejection reason, ignoring the default one")
    void myListings_filtersByStatus_andFillsReason() {
        Listing rejected = Listing.builder().id(1L).sellerId(10L).category(sampleCategory).title("A").price(BigDecimal.ONE)
                .itemCondition(ItemCondition.USED).status(ListingStatus.REJECTED).images(new ArrayList<>()).build();
        Listing removed = Listing.builder().id(2L).sellerId(10L).category(sampleCategory).title("B").price(BigDecimal.ONE)
                .itemCondition(ItemCondition.USED).status(ListingStatus.REMOVED).images(new ArrayList<>()).build();
        List<ListingStatus> statuses = List.of(ListingStatus.REJECTED, ListingStatus.REMOVED);
        when(listingRepository.findBySellerIdAndStatusInOrderByCreatedAtDesc(eq(10L), eq(statuses), any()))
                .thenReturn(new PageImpl<>(List.of(rejected, removed)));
        when(historyRepository.findNewestFirstByListingIds(any())).thenReturn(List.of(
                ListingStatusHistory.builder().listing(rejected).toStatus("REJECTED").reason("Ảnh mờ").build(),
                ListingStatusHistory.builder().listing(rejected).toStatus("REJECTED").reason("Lý do cũ").build(),
                ListingStatusHistory.builder().listing(removed).toStatus("REMOVED").reason("Moderator decision").build()));

        PagedResponse<ListingResponse> page = listingService.getMyListings(10L, 0, 12, statuses);

        assertEquals("Ảnh mờ", page.getContent().get(0).getStatusReason());
        assertNull(page.getContent().get(1).getStatusReason());
        verify(listingRepository, never()).findBySellerIdOrderByCreatedAtDesc(any(), any());
    }

    @Test
    @DisplayName("counts are grouped per status for the caller only")
    void countMyListings_groupsByStatus() {
        when(listingRepository.countBySellerGroupByStatus(10L)).thenReturn(List.<Object[]>of(
                new Object[]{ListingStatus.PUBLISHED, 3L}, new Object[]{ListingStatus.DRAFT, 1L}));
        Map<ListingStatus, Long> counts = listingService.countMyListings(10L);
        assertEquals(Map.of(ListingStatus.PUBLISHED, 3L, ListingStatus.DRAFT, 1L), counts);
        verify(listingRepository).countBySellerGroupByStatus(10L);
    }

    @Test
    @DisplayName("deleting only hides the listing, and a rejected one loses its old approval")
    void deleteListing_owner_hidden() {
        sampleListing.setStatus(ListingStatus.REJECTED);
        sampleListing.setPublishedAt(java.time.LocalDateTime.now());
        when(listingRepository.findByIdAndSellerId(100L, 10L)).thenReturn(Optional.of(sampleListing));
        listingService.deleteListing(100L, 10L);
        listingService.deleteListing(100L, 10L); // đã ẩn thì không làm gì thêm
        assertEquals(ListingStatus.HIDDEN, sampleListing.getStatus());
        assertNull(sampleListing.getPublishedAt());
        verify(historyRepository, times(1)).save(any(ListingStatusHistory.class));
        verify(listingRepository, never()).delete(any(Listing.class));

        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));
        for (ListingStatus next : List.of(ListingStatus.PUBLISHED, ListingStatus.SOLD)) {
            ListingStatusUpdateRequest request = new ListingStatusUpdateRequest();
            request.setStatus(next);
            assertEquals(ErrorCode.LISTING_NOT_APPROVED,
                    assertThrows(AppException.class, () -> listingService.updateSellerStatus(100L, 10L, request)).getErrorCode());
        }
    }

    @Test
    @DisplayName("another user gets 404 when deleting")
    void deleteListing_otherUser_404() {
        when(listingRepository.findByIdAndSellerId(100L, 99L)).thenReturn(Optional.empty());
        AppException ex = assertThrows(AppException.class, () -> listingService.deleteListing(100L, 99L));
        assertEquals(ErrorCode.LISTING_NOT_FOUND, ex.getErrorCode());
        verify(listingRepository, never()).delete(any(Listing.class));
    }

    @Test
    @DisplayName("published and sold listings cannot be deleted")
    void deleteListing_publishedOrSold_400() {
        for (ListingStatus status : List.of(ListingStatus.PUBLISHED, ListingStatus.SOLD, ListingStatus.REMOVED)) {
            sampleListing.setStatus(status);
            when(listingRepository.findByIdAndSellerId(100L, 10L)).thenReturn(Optional.of(sampleListing));
            AppException ex = assertThrows(AppException.class, () -> listingService.deleteListing(100L, 10L));
            assertEquals(ErrorCode.LISTING_STATUS_INVALID, ex.getErrorCode());
        }
        verify(listingRepository, never()).delete(any(Listing.class));
        verify(historyRepository, never()).deleteByListingId(any());
    }

    @Test
    @DisplayName("hide-all: chỉ ẩn tin còn có thể hiện ra chợ (không đụng SOLD), ghi lịch sử, gọi lại thì không còn gì để ẩn")
    void testHideAllBySeller() {
        Listing published = Listing.builder().id(1L).sellerId(10L).status(ListingStatus.PUBLISHED).build();
        Listing draft = Listing.builder().id(2L).sellerId(10L).status(ListingStatus.DRAFT).build();
        when(listingRepository.findBySellerIdAndStatusIn(eq(10L), any())).thenReturn(List.of(published, draft)).thenReturn(List.of());

        assertEquals(2, listingService.hideAllBySeller(10L, "x"));
        assertEquals(ListingStatus.HIDDEN, published.getStatus());
        assertEquals(ListingStatus.HIDDEN, draft.getStatus());
        verify(historyRepository, times(2)).save(any(ListingStatusHistory.class));
        verify(listingRepository).findBySellerIdAndStatusIn(10L, List.of(
                ListingStatus.PUBLISHED, ListingStatus.PENDING_REVIEW, ListingStatus.PENDING_PAYMENT, ListingStatus.DRAFT));

        assertEquals(0, listingService.hideAllBySeller(10L, "x")); // idempotent
    }

    @Test
    @DisplayName("Unpaid draft cannot enter the review queue; a rejected listing is not charged again")
    void feeIsRequiredOnceBeforeReview() {
        sampleListing.addImage(ListingImage.builder().storageKey("a.jpg").mimeType("image/jpeg").build());
        when(listingRepository.findById(100L)).thenReturn(Optional.of(sampleListing));
        doThrow(new AppException(ErrorCode.LISTING_FEE_UNPAID)).when(feeClient).requirePaid(100L);
        assertEquals(ErrorCode.LISTING_FEE_UNPAID, assertThrows(AppException.class, () -> listingService.submitForReview(100L, 10L)).getErrorCode());
        assertEquals(ListingStatus.DRAFT, sampleListing.getStatus());

        when(listingRepository.save(any(Listing.class))).thenAnswer(i -> i.getArgument(0));
        sampleListing.setStatus(ListingStatus.REJECTED);
        assertEquals(ListingStatus.PENDING_REVIEW, listingService.submitForReview(100L, 10L).getStatus());

        when(categoryRepository.findById(1L)).thenReturn(Optional.of(sampleCategory));
        CreateListingRequest direct = CreateListingRequest.builder().categoryId(1L).title("Sách").description("Mô tả")
                .price(BigDecimal.ONE).itemCondition(ItemCondition.USED).submitForReview(true).build();
        assertEquals(ErrorCode.LISTING_FEE_UNPAID, assertThrows(AppException.class, () -> listingService.createListing(10L, direct)).getErrorCode());
    }

    @Test
    void submitForReviewStopsWhenKeywordGuardRejects() {
        Listing draft = Listing.builder().id(77L).sellerId(5L).title("Bán đồ cấm").description("x").status(ListingStatus.DRAFT)
                .images(new java.util.ArrayList<>(java.util.List.of(com.stu.marketplace.listing.entity.ListingImage.builder().storageKey("a.jpg").mimeType("image/jpeg").build())))
                .build();
        when(listingRepository.findById(77L)).thenReturn(java.util.Optional.of(draft));
        org.mockito.Mockito.doThrow(new com.stu.marketplace.common.exception.AppException(com.stu.marketplace.common.exception.ErrorCode.BAD_REQUEST, "cấm"))
                .when(keywordGuard).check("Bán đồ cấm", "x");
        org.junit.jupiter.api.Assertions.assertThrows(com.stu.marketplace.common.exception.AppException.class, () -> listingService.submitForReview(77L, 5L));
        org.junit.jupiter.api.Assertions.assertEquals(ListingStatus.DRAFT, draft.getStatus());
        org.mockito.Mockito.verify(listingRepository, org.mockito.Mockito.never()).save(any());
    }
}
