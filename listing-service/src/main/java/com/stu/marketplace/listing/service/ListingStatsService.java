package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.listing.dto.ListingStatsResponse;
import com.stu.marketplace.listing.dto.ListingStatsResponse.*;
import com.stu.marketplace.listing.dto.ModerationLogResponse;
import com.stu.marketplace.listing.dto.PagedResponse;
import com.stu.marketplace.listing.entity.Category;
import com.stu.marketplace.listing.entity.ListingStatus;
import com.stu.marketplace.listing.entity.ListingStatusHistory;
import com.stu.marketplace.listing.repository.CategoryRepository;
import com.stu.marketplace.listing.repository.ListingRepository;
import com.stu.marketplace.listing.repository.ListingStatusHistoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Mọi số đếm đều GROUP BY trong database; ở đây chỉ gộp danh mục con vào gốc và điền ngày trống bằng 0. */
@Service
@RequiredArgsConstructor
public class ListingStatsService {

    public static final Set<Integer> ALLOWED_DAYS = Set.of(7, 14, 30);

    private final ListingRepository listingRepository;
    private final ListingStatusHistoryRepository historyRepository;
    private final CategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public ListingStatsResponse stats(int days) {
        if (!ALLOWED_DAYS.contains(days)) throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ xem được 7, 14 hoặc 30 ngày.");
        LocalDate today = LocalDate.now();
        LocalDate first = today.minusDays(days - 1L);
        LocalDateTime since = first.atStartOfDay();

        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (ListingStatus s : ListingStatus.values()) byStatus.put(s.name(), 0L);
        for (Object[] r : listingRepository.countGroupByStatus()) byStatus.put(((ListingStatus) r[0]).name(), (Long) r[1]);

        List<Category> categories = categoryRepository.findAll();
        Map<Long, Category> byId = categories.stream().collect(Collectors.toMap(Category::getId, Function.identity()));
        Function<Long, Category> rootOf = id -> {
            Category c = byId.get(id);
            while (c != null && c.getParent() != null && byId.containsKey(c.getParent().getId())) c = byId.get(c.getParent().getId());
            return c;
        };

        Map<Long, Long> published = new HashMap<>();
        for (Object[] r : listingRepository.countByCategoryWithStatus(ListingStatus.PUBLISHED)) {
            Category root = rootOf.apply((Long) r[0]);
            if (root != null) published.merge(root.getId(), (Long) r[1], Long::sum);
        }
        List<CategoryCount> byCategory = categories.stream().filter(c -> c.getParent() == null)
                .map(c -> new CategoryCount(c.getId(), c.getName(), Boolean.TRUE.equals(c.getIsActive()), published.getOrDefault(c.getId(), 0L)))
                .sorted(Comparator.comparingLong(CategoryCount::count).reversed().thenComparing(CategoryCount::name))
                .toList();

        List<SellerCount> bySeller = listingRepository.countBySeller(ListingStatus.REMOVED).stream()
                .map(r -> new SellerCount((Long) r[0], (Long) r[1])).toList();

        Map<LocalDate, long[]> perDay = new TreeMap<>();
        for (int i = 0; i < days; i++) perDay.put(first.plusDays(i), new long[2]);
        for (Object[] r : historyRepository.countReviewsByDay(since)) {
            long[] slot = perDay.get((LocalDate) r[0]);
            if (slot != null) slot["PUBLISHED".equals(r[1]) ? 0 : 1] += (Long) r[2];
        }
        List<DailyReview> daily = perDay.entrySet().stream().map(e -> new DailyReview(e.getKey(), e.getValue()[0], e.getValue()[1])).toList();

        List<ModeratorReview> byModerator = historyRepository.countReviewsByActor(since).stream()
                .map(r -> new ModeratorReview((Long) r[0], (Long) r[1], (LocalDateTime) r[2]))
                .sorted(Comparator.comparingLong(ModeratorReview::reviewed).reversed()).toList();

        Map<Long, long[]> approvals = new LinkedHashMap<>();
        for (Object[] r : historyRepository.countReviewsByCategory(since)) {
            Category root = rootOf.apply((Long) r[0]);
            if (root == null) continue;
            approvals.computeIfAbsent(root.getId(), k -> new long[2])["PUBLISHED".equals(r[1]) ? 0 : 1] += (Long) r[2];
        }
        List<CategoryApproval> approvalByCategory = approvals.entrySet().stream()
                .map(e -> new CategoryApproval(e.getKey(), byId.get(e.getKey()).getName(), e.getValue()[0], e.getValue()[1]))
                .sorted(Comparator.comparingLong((CategoryApproval a) -> a.approved() + a.rejected()).reversed()).toList();

        return new ListingStatsResponse(days, byStatus, byCategory, bySeller, daily, byModerator, approvalByCategory);
    }

    @Transactional(readOnly = true)
    public PagedResponse<ModerationLogResponse> moderationLogs(int page, int size) {
        Page<ListingStatusHistory> result = historyRepository.findStaffActions(PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), 200)));
        return PagedResponse.<ModerationLogResponse>builder()
                .content(result.getContent().stream().map(h -> new ModerationLogResponse(h.getId(), h.getListing().getId(), h.getListing().getTitle(),
                        h.getFromStatus(), h.getToStatus(), h.getActorId(), h.getReason(), h.getCreatedAt())).toList())
                .page(result.getNumber()).size(result.getSize()).totalElements(result.getTotalElements())
                .totalPages(result.getTotalPages()).last(result.isLast()).build();
    }
}
