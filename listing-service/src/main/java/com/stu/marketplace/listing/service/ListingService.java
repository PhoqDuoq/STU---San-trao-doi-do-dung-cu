package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.listing.dto.*;
import com.stu.marketplace.listing.entity.*;
import com.stu.marketplace.listing.repository.CategoryRepository;
import com.stu.marketplace.listing.repository.ListingRepository;
import com.stu.marketplace.listing.repository.ListingStatusHistoryRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.*;

/**
 * Vòng đời tin đăng.
 * DRAFT (nháp) → trả phí → PENDING_REVIEW (chờ duyệt) → PUBLISHED (đang hiện) hoặc REJECTED (bị từ chối, sửa rồi gửi lại).
 * Tin đang hiện có thể HIDDEN (ẩn) hoặc SOLD (đã bán); sửa tin đang hiện/ẩn có thể phải duyệt lại.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ListingService {

    private final ListingRepository listingRepository;
    private final CategoryRepository categoryRepository;
    private final ListingStatusHistoryRepository historyRepository;
    private final CategoryService categoryService;
    private final KeywordGuard keywordGuard;
    private final ListingFeeClient listingFeeClient;
    private final ListingMediaService mediaService;

    private static final String DEFAULT_MODERATION_REASON = "Moderator decision";
    /** Trạng thái được phép chuyển sang REJECTED (từ chối khi chờ duyệt, hoặc gỡ tin đang hiện/đang ẩn). */
    static final Set<ListingStatus> REJECTABLE = EnumSet.of(ListingStatus.PENDING_REVIEW, ListingStatus.PUBLISHED, ListingStatus.HIDDEN);
    private static final Set<ListingStatus> DELETABLE = EnumSet.of(ListingStatus.DRAFT, ListingStatus.PENDING_PAYMENT,
            ListingStatus.PENDING_REVIEW, ListingStatus.REJECTED, ListingStatus.HIDDEN);

    @Transactional
    public ListingResponse createListing(Long sellerId, CreateListingRequest request) {
        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new AppException(ErrorCode.CATEGORY_NOT_FOUND));

        // Tin vừa tạo chưa thể có hoá đơn: phải lưu nháp, trả phí rồi mới gọi submit-review.
        if (Boolean.TRUE.equals(request.getSubmitForReview())) throw new AppException(ErrorCode.LISTING_FEE_UNPAID);

        Listing listing = Listing.builder()
                .sellerId(sellerId)
                .category(category)
                .title(request.getTitle().trim())
                .description(request.getDescription().trim())
                .price(request.getPrice())
                .itemCondition(request.getItemCondition())
                .conditionPercent(request.getConditionPercent() != null ? request.getConditionPercent().byteValue() : null)
                .status(ListingStatus.DRAFT)
                .build();

        validateMedia(request.getImages() == null ? List.of() : request.getImages());
        if (request.getImages() != null && !request.getImages().isEmpty()) {
            if (request.getImages().size() > 10) {
                throw new AppException(ErrorCode.MAX_IMAGES_EXCEEDED);
            }
            int order = 0;
            for (ListingImageDto imgDto : request.getImages()) {
                ListingImage img = ListingImage.builder()
                        .storageKey(mediaService.storeImage(imgDto.getStorageKey()))
                        .mimeType(StringUtils.hasText(imgDto.getMimeType()) ? imgDto.getMimeType() : "image/jpeg")
                        .sortOrder(imgDto.getSortOrder() != null ? imgDto.getSortOrder().shortValue() : (short) order++)
                        .build();
                listing.addImage(img);
            }
        }

        listing = listingRepository.save(listing);

        historyRepository.save(ListingStatusHistory.builder()
                .listing(listing)
                .fromStatus(null)
                .toStatus(ListingStatus.DRAFT.name())
                .actorId(sellerId)
                .reason("Listing created")
                .build());

        return mapToResponse(listing);
    }

    @Transactional
    public ListingResponse updateListing(Long listingId, Long currentUserId, UpdateListingRequest request) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));

        if (!listing.getSellerId().equals(currentUserId)) {
            throw new AppException(ErrorCode.UNAUTHORIZED_LISTING_ACTION);
        }

        if (listing.getStatus() == ListingStatus.SOLD || listing.getStatus() == ListingStatus.REMOVED) {
            throw new AppException(ErrorCode.LISTING_STATUS_INVALID);
        }

        if (request.getCategoryId() != null) {
            Category category = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new AppException(ErrorCode.CATEGORY_NOT_FOUND));
            listing.setCategory(category);
        }

        if (StringUtils.hasText(request.getTitle())) {
            listing.setTitle(request.getTitle().trim());
        }
        if (StringUtils.hasText(request.getDescription())) {
            listing.setDescription(request.getDescription().trim());
        }
        if (request.getPrice() != null) {
            listing.setPrice(request.getPrice());
        }
        if (request.getItemCondition() != null) {
            listing.setItemCondition(request.getItemCondition());
        }
        if (request.getConditionPercent() != null) {
            listing.setConditionPercent(request.getConditionPercent().byteValue());
        }

        if (request.getImages() != null) {
            if (request.getImages().size() > 10) {
                throw new AppException(ErrorCode.MAX_IMAGES_EXCEEDED);
            }
            validateMedia(request.getImages());
            listing.getImages().clear();
            int order = 0;
            for (ListingImageDto imgDto : request.getImages()) {
                ListingImage img = ListingImage.builder()
                        .storageKey(mediaService.storeImage(imgDto.getStorageKey()))
                        .mimeType(StringUtils.hasText(imgDto.getMimeType()) ? imgDto.getMimeType() : "image/jpeg")
                        .sortOrder(imgDto.getSortOrder() != null ? imgDto.getSortOrder().shortValue() : (short) order++)
                        .build();
                listing.addImage(img);
            }
        }

        boolean requiresModeration = listing.getStatus() == ListingStatus.PUBLISHED || listing.getStatus() == ListingStatus.HIDDEN;
        String previousStatus = listing.getStatus().name();
        if (requiresModeration) {
            keywordGuard.check(listing.getTitle(), listing.getDescription());
            listing.setStatus(ListingStatus.PENDING_REVIEW);
            listing.setPublishedAt(null);
        }

        listing = listingRepository.save(listing);

        if (requiresModeration) {
            historyRepository.save(ListingStatusHistory.builder()
                    .listing(listing)
                    .fromStatus(previousStatus)
                    .toStatus(ListingStatus.PENDING_REVIEW.name())
                    .actorId(currentUserId)
                    .reason("Listing updated by seller - submitted for re-moderation")
                    .build());
        }

        return mapToResponse(listing);
    }

    /** Ít nhất 1 ảnh, tối đa 1 video, video phải là file do ListingMediaService lưu, và ảnh bìa (sortOrder nhỏ nhất) không được là video. */
    static void validateMedia(List<ListingImageDto> items) {
        ListingImageDto cover = null;
        int videos = 0;
        for (int i = 0; i < items.size(); i++) {
            ListingImageDto item = items.get(i);
            boolean video = item.getMimeType() != null && item.getMimeType().startsWith("video/");
            if (video) {
                videos++;
                if (!ListingMediaService.isStoredVideoUrl(item.getStorageKey())) {
                    throw new AppException(ErrorCode.BAD_REQUEST, "Video không hợp lệ.");
                }
            }
            int order = item.getSortOrder() != null ? item.getSortOrder() : i;
            int coverOrder = cover == null ? Integer.MAX_VALUE : (cover.getSortOrder() != null ? cover.getSortOrder() : items.indexOf(cover));
            if (order < coverOrder) cover = item;
        }
        if (videos == items.size()) throw new AppException(ErrorCode.BAD_REQUEST, "Cần ít nhất 1 ảnh sản phẩm.");
        if (videos > 1) throw new AppException(ErrorCode.BAD_REQUEST, "Mỗi tin chỉ được 1 video.");
        if (cover != null && cover.getMimeType() != null && cover.getMimeType().startsWith("video/")) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Ảnh bìa phải là ảnh, không phải video.");
        }
    }

    @Transactional
    public ListingResponse submitForReview(Long listingId, Long currentUserId) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));

        if (!listing.getSellerId().equals(currentUserId)) {
            throw new AppException(ErrorCode.UNAUTHORIZED_LISTING_ACTION);
        }

        if (listing.getStatus() != ListingStatus.DRAFT && listing.getStatus() != ListingStatus.REJECTED) {
            throw new AppException(ErrorCode.LISTING_STATUS_INVALID);
        }

        // Tin nháp cũ có thể chưa có ảnh: bắt thêm ảnh trước khi gửi duyệt.
        if (listing.getImages().stream().noneMatch(img -> img.getMimeType() == null || !img.getMimeType().startsWith("video/"))) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Cần ít nhất 1 ảnh sản phẩm.");
        }

        keywordGuard.check(listing.getTitle(), listing.getDescription());
        // Tin bị từ chối đã trả phí ở lần gửi đầu nên không thu lại.
        if (listing.getStatus() == ListingStatus.DRAFT) listingFeeClient.requirePaid(listingId);
        String previousStatus = listing.getStatus().name();
        listing.setStatus(ListingStatus.PENDING_REVIEW);
        listing = listingRepository.save(listing);

        historyRepository.save(ListingStatusHistory.builder()
                .listing(listing)
                .fromStatus(previousStatus)
                .toStatus(ListingStatus.PENDING_REVIEW.name())
                .actorId(currentUserId)
                .reason("Submitted for moderation review")
                .build());

        return mapToResponse(listing);
    }

    @Transactional
    public ListingResponse moderateListing(Long listingId, Long moderatorId, ListingStatusUpdateRequest request) {
        Listing listing = listingRepository.findForModeration(listingId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));

        if (request.getStatus() != ListingStatus.PUBLISHED && request.getStatus() != ListingStatus.REJECTED) {
            throw new AppException(ErrorCode.LISTING_STATUS_INVALID);
        }
        ListingStatus from = listing.getStatus();
        if (request.getStatus() == ListingStatus.REJECTED && from == ListingStatus.REJECTED) {
            // Đã gỡ rồi (ReportService gỡ lại cùng tin): coi như xong, không ghi thêm lịch sử.
            return mapToResponse(listing);
        }
        if (request.getStatus() == ListingStatus.PUBLISHED && from != ListingStatus.PENDING_REVIEW) {
            throw new AppException(ErrorCode.CONFLICT, "Tin này không còn chờ duyệt, có thể người khác vừa xử lý. Tải lại để xem trạng thái mới.");
        }
        if (request.getStatus() == ListingStatus.REJECTED && !REJECTABLE.contains(from)) {
            throw new AppException(ErrorCode.CONFLICT, "Không gỡ được tin đang ở trạng thái này (đã bán, bản nháp hoặc đã xoá).");
        }

        String previousStatus = listing.getStatus().name();
        listing.setStatus(request.getStatus());
        if (request.getStatus() == ListingStatus.PUBLISHED) {
            listing.setPublishedAt(LocalDateTime.now());
        }
        listing = listingRepository.save(listing);

        historyRepository.save(ListingStatusHistory.builder()
                .listing(listing)
                .fromStatus(previousStatus)
                .toStatus(request.getStatus().name())
                .actorId(moderatorId)
                .reason(StringUtils.hasText(request.getReason()) ? request.getReason() : DEFAULT_MODERATION_REASON)
                .build());

        return mapToResponse(listing);
    }

    @Transactional
    public ListingResponse updateSellerStatus(Long listingId, Long currentUserId, ListingStatusUpdateRequest request) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));

        if (!listing.getSellerId().equals(currentUserId)) {
            throw new AppException(ErrorCode.UNAUTHORIZED_LISTING_ACTION);
        }

        // Allowed seller transitions:
        // 1. HIDDEN: Only allowed if current status is PUBLISHED.
        // 2. PUBLISHED (unhiding): Only allowed if current status is HIDDEN AND listing was previously approved by moderator (publishedAt != null).
        // 3. SOLD: Only allowed if current status is PUBLISHED or HIDDEN.
        // Direct transition to PUBLISHED without prior approval is rejected with LISTING_NOT_APPROVED.
        // All other illegal transitions reject with LISTING_STATUS_INVALID.
        if (request.getStatus() == ListingStatus.HIDDEN) {
            if (listing.getStatus() != ListingStatus.PUBLISHED) {
                throw new AppException(ErrorCode.LISTING_STATUS_INVALID);
            }
        } else if (request.getStatus() == ListingStatus.PUBLISHED) {
            if (listing.getStatus() != ListingStatus.HIDDEN) {
                throw new AppException(ErrorCode.LISTING_STATUS_INVALID);
            }
            if (listing.getPublishedAt() == null) {
                throw new AppException(ErrorCode.LISTING_NOT_APPROVED);
            }
        } else if (request.getStatus() == ListingStatus.SOLD) {
            if (listing.getStatus() != ListingStatus.PUBLISHED && listing.getStatus() != ListingStatus.HIDDEN) {
                throw new AppException(ErrorCode.LISTING_STATUS_INVALID);
            }
            // Tin đã bán hiện trên hồ sơ công khai nên cũng phải từng được duyệt.
            if (listing.getPublishedAt() == null) {
                throw new AppException(ErrorCode.LISTING_NOT_APPROVED);
            }
        } else {
            throw new AppException(ErrorCode.LISTING_STATUS_INVALID);
        }

        String previousStatus = listing.getStatus().name();
        listing.setStatus(request.getStatus());
        if (request.getStatus() == ListingStatus.SOLD) {
            listing.setSoldAt(LocalDateTime.now());
        }
        listing = listingRepository.save(listing);

        historyRepository.save(ListingStatusHistory.builder()
                .listing(listing)
                .fromStatus(previousStatus)
                .toStatus(request.getStatus().name())
                .actorId(currentUserId)
                .reason(StringUtils.hasText(request.getReason()) ? request.getReason() : "Seller status update")
                .build());

        return mapToResponse(listing);
    }

    @Transactional(readOnly = true)
    public ListingDetailResponse getListingById(Long listingId, Long currentUserId, boolean isModerator) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));

        boolean isSeller = currentUserId != null && listing.getSellerId().equals(currentUserId);

        // If not published, only the seller or moderator/admin can view it
        if (listing.getStatus() != ListingStatus.PUBLISHED && !isSeller && !isModerator) {
            throw new AppException(ErrorCode.LISTING_NOT_FOUND);
        }

        ListingDetailResponse response = new ListingDetailResponse();
        copyProperties(mapToResponse(listing), response);

        if (isSeller || isModerator) {
            List<ListingStatusHistoryDto> history = historyRepository.findByListingIdOrderByCreatedAtDesc(listingId).stream()
                    .map(h -> ListingStatusHistoryDto.builder()
                            .id(h.getId())
                            .listingId(listingId)
                            .fromStatus(h.getFromStatus())
                            .toStatus(h.getToStatus())
                            .actorId(h.getActorId())
                            .reason(h.getReason())
                            .createdAt(h.getCreatedAt())
                            .build())
                    .toList();
            response.setStatusHistory(history);
        }

        return response;
    }

    @Transactional(readOnly = true)
    public PagedResponse<ListingResponse> searchListings(ListingFilterRequest filter, boolean isStaff) {
        Sort.Direction direction = "ASC".equalsIgnoreCase(filter.getSortDir()) ? Sort.Direction.ASC : Sort.Direction.DESC;
        String sortBy = StringUtils.hasText(filter.getSortBy()) ? filter.getSortBy() : "createdAt";
        Pageable pageable = PageRequest.of(Math.max(0, filter.getPage()), Math.max(1, filter.getSize()), Sort.by(direction, sortBy));

        Specification<Listing> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            // Public catalog search enforces PUBLISHED (or SOLD when viewing a seller's profile); staff can filter by any status
            if (isStaff && filter.getStatus() != null) {
                predicates.add(cb.equal(root.get("status"), filter.getStatus()));
            } else if (isStaff && Boolean.TRUE.equals(filter.getAllStatuses())) {
                // Nhân sự xem mọi trạng thái: không thêm điều kiện.
            } else if (filter.getSellerId() != null && filter.getStatus() == ListingStatus.SOLD) {
                predicates.add(cb.equal(root.get("status"), ListingStatus.SOLD));
            } else {
                predicates.add(cb.equal(root.get("status"), ListingStatus.PUBLISHED));
            }

            if (filter.getSellerId() != null) {
                predicates.add(cb.equal(root.get("sellerId"), filter.getSellerId()));
            }

            if (StringUtils.hasText(filter.getKeyword())) {
                String[] tokens = filter.getKeyword().trim().toLowerCase().split("\\s+");
                for (String token : tokens) {
                    if (token.isEmpty()) continue;
                    String pattern = "%" + token + "%";
                    Predicate titlePredicate = cb.like(cb.lower(root.get("title")), pattern);
                    Predicate descPredicate = cb.like(cb.lower(root.get("description")), pattern);
                    predicates.add(cb.or(titlePredicate, descPredicate));
                }
            }

            if (filter.getCategoryId() != null) {
                predicates.add(cb.equal(root.get("category").get("id"), filter.getCategoryId()));
            }

            if (filter.getMinPrice() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), filter.getMinPrice()));
            }

            if (filter.getMaxPrice() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), filter.getMaxPrice()));
            }

            if (filter.getCondition() != null) {
                predicates.add(cb.equal(root.get("itemCondition"), filter.getCondition()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Listing> page = listingRepository.findAll(spec, pageable);
        List<ListingResponse> content = page.getContent().stream().map(this::mapToResponse).toList();

        return PagedResponse.<ListingResponse>builder()
                .content(content)
                .page(page.getNumber())
                .size(page.getSize())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .last(page.isLast())
                .build();
    }

    @Transactional(readOnly = true)
    public PagedResponse<ListingResponse> getMyListings(Long sellerId, int page, int size, List<ListingStatus> statuses) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.max(1, size), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Listing> listingPage = statuses == null || statuses.isEmpty()
                ? listingRepository.findBySellerIdOrderByCreatedAtDesc(sellerId, pageable)
                : listingRepository.findBySellerIdAndStatusInOrderByCreatedAtDesc(sellerId, statuses, pageable);

        Map<Long, String> reasons = rejectionReasons(listingPage.getContent());
        List<ListingResponse> content = listingPage.getContent().stream().map(listing -> {
            ListingResponse response = mapToResponse(listing);
            response.setStatusReason(reasons.get(listing.getId()));
            return response;
        }).toList();
        return PagedResponse.<ListingResponse>builder()
                .content(content)
                .page(listingPage.getNumber())
                .size(listingPage.getSize())
                .totalElements(listingPage.getTotalElements())
                .totalPages(listingPage.getTotalPages())
                .last(listingPage.isLast())
                .build();
    }

    /** Lý do của lần chuyển gần nhất sang trạng thái hiện tại (REJECTED/REMOVED), một query cho cả trang. */
    private Map<Long, String> rejectionReasons(List<Listing> listings) {
        Map<Long, ListingStatus> rejected = new HashMap<>();
        for (Listing l : listings) {
            if (l.getStatus() == ListingStatus.REJECTED || l.getStatus() == ListingStatus.REMOVED) rejected.put(l.getId(), l.getStatus());
        }
        Map<Long, String> reasons = new HashMap<>();
        if (rejected.isEmpty()) return reasons;
        Set<Long> done = new HashSet<>();
        for (ListingStatusHistory h : historyRepository.findNewestFirstByListingIds(rejected.keySet())) {
            Long id = h.getListing().getId();
            if (done.contains(id) || !rejected.get(id).name().equals(h.getToStatus())) continue;
            done.add(id);
            if (StringUtils.hasText(h.getReason()) && !DEFAULT_MODERATION_REASON.equals(h.getReason())) reasons.put(id, h.getReason());
        }
        return reasons;
    }

    @Transactional(readOnly = true)
    public Map<ListingStatus, Long> countMyListings(Long sellerId) {
        Map<ListingStatus, Long> counts = new EnumMap<>(ListingStatus.class);
        for (Object[] row : listingRepository.countBySellerGroupByStatus(sellerId)) counts.put((ListingStatus) row[0], (Long) row[1]);
        return counts;
    }

    /** "Xóa" chỉ chuyển tin sang HIDDEN; ListingCleanupService mới xóa khỏi DB sau thời hạn. SOLD/REMOVED giữ để đối chiếu báo cáo. */
    @Transactional
    public void deleteListing(Long listingId, Long currentUserId) {
        Listing listing = listingRepository.findByIdAndSellerId(listingId, currentUserId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));
        if (!DELETABLE.contains(listing.getStatus())) {
            throw new AppException(ErrorCode.LISTING_STATUS_INVALID, listing.getStatus() == ListingStatus.PUBLISHED
                    ? "Hãy ẩn tin trước khi xóa" : "Không thể xóa tin đã bán hoặc đã bị gỡ");
        }
        if (listing.getStatus() == ListingStatus.HIDDEN) return;
        hide(listing, currentUserId, "Người bán xóa tin");
        log.info("Listing {} hidden (deleted) by seller {}", listingId, currentUserId);
    }

    @Transactional(readOnly = true)
    public PagedResponse<ListingResponse> getPendingListings(int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.max(1, size), Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<Listing> listingPage = listingRepository.findByStatusOrderByCreatedAtDesc(ListingStatus.PENDING_REVIEW, pageable);

        List<ListingResponse> content = listingPage.getContent().stream().map(this::mapToResponse).toList();
        return PagedResponse.<ListingResponse>builder()
                .content(content)
                .page(listingPage.getNumber())
                .size(listingPage.getSize())
                .totalElements(listingPage.getTotalElements())
                .totalPages(listingPage.getTotalPages())
                .last(listingPage.isLast())
                .build();
    }

    @Transactional
    public ListingResponse boostListing(Long listingId, int durationDays) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));

        LocalDateTime now = LocalDateTime.now();
        // Gia hạn cộng dồn nếu tin vẫn đang được đẩy.
        LocalDateTime from = listing.getBoostedUntil() != null && listing.getBoostedUntil().isAfter(now) ? listing.getBoostedUntil() : now;
        listing.setBoostedUntil(from.plusDays(durationDays));
        listing.setUpdatedAt(now);
        listing = listingRepository.save(listing);

        historyRepository.save(ListingStatusHistory.builder()
                .listing(listing)
                .fromStatus(listing.getStatus().name())
                .toStatus(listing.getStatus().name())
                .actorId(listing.getSellerId())
                .reason("Listing priority boosted for " + durationDays + " days")
                .build());

        log.info("Listing {} successfully boosted for {} days", listingId, durationDays);
        return mapToResponse(listing);
    }

    @Transactional
    public ListingResponse syncListingSold(Long listingId, String reason) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new AppException(ErrorCode.LISTING_NOT_FOUND));

        String previousStatus = listing.getStatus().name();
        listing.setStatus(ListingStatus.SOLD);
        listing.setSoldAt(LocalDateTime.now());
        listing.setUpdatedAt(LocalDateTime.now());
        listing = listingRepository.save(listing);

        historyRepository.save(ListingStatusHistory.builder()
                .listing(listing)
                .fromStatus(previousStatus)
                .toStatus(ListingStatus.SOLD.name())
                .actorId(listing.getSellerId())
                .reason(StringUtils.hasText(reason) ? reason : "Sold via transaction handover")
                .build());

        log.info("Listing {} status synchronized to SOLD via internal sync (previous: {})", listingId, previousStatus);
        return mapToResponse(listing);
    }

    /** Tin còn có thể hiện ra chợ; SOLD giữ nguyên để lịch sử giao dịch không đổi. */
    static final List<ListingStatus> HIDE_ON_DEACTIVATE = List.of(
            ListingStatus.PUBLISHED, ListingStatus.PENDING_REVIEW, ListingStatus.PENDING_PAYMENT, ListingStatus.DRAFT);

    private void hide(Listing listing, Long actorId, String reason) {
        String previousStatus = listing.getStatus().name();
        // Tin chưa được duyệt ở lần gửi gần nhất: bỏ dấu duyệt cũ để người bán không "hiện lại" vượt qua kiểm duyệt.
        if (listing.getStatus() != ListingStatus.PUBLISHED) listing.setPublishedAt(null);
        listing.setStatus(ListingStatus.HIDDEN);
        listing.setUpdatedAt(LocalDateTime.now());
        listingRepository.save(listing);
        historyRepository.save(ListingStatusHistory.builder()
                .listing(listing)
                .fromStatus(previousStatus)
                .toStatus(ListingStatus.HIDDEN.name())
                .actorId(actorId)
                .reason(reason)
                .build());
    }

    /** Tài khoản bị khoá hoặc ngừng hoạt động: chuyển tin sang HIDDEN (đảo ngược được). Gọi lại nhiều lần cho cùng kết quả. */
    @Transactional
    public int hideAllBySeller(Long sellerId, String reason) {
        List<Listing> listings = listingRepository.findBySellerIdAndStatusIn(sellerId, HIDE_ON_DEACTIVATE);
        listings.forEach(listing -> hide(listing, sellerId, reason));
        log.info("Hid {} listings of seller {}: {}", listings.size(), sellerId, reason);
        return listings.size();
    }

    public ListingResponse mapToResponse(Listing listing) {
        List<ListingImageDto> images = listing.getImages().stream()
                .map(img -> ListingImageDto.builder()
                        .id(img.getId())
                        .storageKey(img.getStorageKey())
                        .mimeType(img.getMimeType())
                        .sortOrder(img.getSortOrder() != null ? img.getSortOrder().intValue() : 0)
                        .build())
                .toList();

        return ListingResponse.builder()
                .id(listing.getId())
                .sellerId(listing.getSellerId())
                .category(categoryService.mapToDto(listing.getCategory()))
                .title(listing.getTitle())
                .description(listing.getDescription())
                .price(listing.getPrice())
                .itemCondition(listing.getItemCondition())
                .conditionPercent(listing.getConditionPercent() != null ? listing.getConditionPercent().intValue() : null)
                .status(listing.getStatus())
                .publishedAt(listing.getPublishedAt())
                .soldAt(listing.getSoldAt())
                .createdAt(listing.getCreatedAt())
                .updatedAt(listing.getUpdatedAt())
                .images(images)
                .boosted(listing.getBoostedUntil() != null && listing.getBoostedUntil().isAfter(LocalDateTime.now()))
                .build();
    }

    private void copyProperties(ListingResponse source, ListingDetailResponse target) {
        target.setId(source.getId());
        target.setSellerId(source.getSellerId());
        target.setCategory(source.getCategory());
        target.setTitle(source.getTitle());
        target.setDescription(source.getDescription());
        target.setPrice(source.getPrice());
        target.setItemCondition(source.getItemCondition());
        target.setConditionPercent(source.getConditionPercent());
        target.setStatus(source.getStatus());
        target.setPublishedAt(source.getPublishedAt());
        target.setSoldAt(source.getSoldAt());
        target.setCreatedAt(source.getCreatedAt());
        target.setUpdatedAt(source.getUpdatedAt());
        target.setImages(source.getImages());
        target.setBoosted(source.isBoosted());
    }
}
