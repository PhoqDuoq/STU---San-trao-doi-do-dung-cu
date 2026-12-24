package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.interaction.dto.*;
import com.stu.marketplace.interaction.entity.ListingView;
import com.stu.marketplace.interaction.entity.UserSearch;
import com.stu.marketplace.interaction.repository.ConversationRepository;
import com.stu.marketplace.interaction.repository.ListingViewRepository;
import com.stu.marketplace.interaction.repository.UserSearchRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Lịch sử xem tin và tìm kiếm của chính người dùng; luôn lọc theo userId của principal. */
@Service
@RequiredArgsConstructor
public class ActivityService {

    static final int MAX_VIEWS = 30;
    static final int MAX_RECENT = 5;
    static final int MAX_SAVED = 10;
    static final int MAX_STATS_IDS = 50;

    private final ListingViewRepository viewRepository;
    private final UserSearchRepository searchRepository;
    private final ConversationRepository conversationRepository;

    // shortcut: views chỉ đếm người đăng nhập và listing_views giữ 30 tin gần nhất mỗi người nên có thể thấp hơn thực tế; cần đếm chính xác thì thêm cột view_count ở listing-service
    @Transactional(readOnly = true)
    public List<ListingStatsResponse> listingStats(List<Long> ids) {
        Set<Long> unique = new LinkedHashSet<>(ids == null ? List.of() : ids);
        unique.remove(null);
        if (unique.isEmpty() || unique.size() > MAX_STATS_IDS) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Cần từ 1 đến " + MAX_STATS_IDS + " mã tin");
        }
        Map<Long, Long> views = toMap(viewRepository.countByListingIds(unique));
        Map<Long, Long> chats = toMap(conversationRepository.countByListingIds(unique));
        return unique.stream().map(id -> new ListingStatsResponse(id, views.getOrDefault(id, 0L), chats.getOrDefault(id, 0L))).toList();
    }

    private static Map<Long, Long> toMap(List<Object[]> rows) {
        Map<Long, Long> map = new HashMap<>();
        for (Object[] row : rows) map.put((Long) row[0], (Long) row[1]);
        return map;
    }

    @Transactional
    public void recordView(Long userId, ViewRequest request) {
        ListingView view = viewRepository.findByUserIdAndListingId(userId, request.getListingId())
                .orElseGet(() -> ListingView.builder().userId(userId).listingId(request.getListingId()).build());
        view.setCategoryId(request.getCategoryId());
        view.setViewedAt(LocalDateTime.now());
        viewRepository.save(view);
        List<ListingView> all = viewRepository.findByUserIdOrderByViewedAtDescIdDesc(userId);
        if (all.size() > MAX_VIEWS) viewRepository.deleteAll(all.subList(MAX_VIEWS, all.size()));
    }

    @Transactional(readOnly = true)
    public List<ViewResponse> views(Long userId) {
        return viewRepository.findByUserIdOrderByViewedAtDescIdDesc(userId).stream().limit(MAX_VIEWS)
                .map(v -> new ViewResponse(v.getListingId(), v.getCategoryId(), v.getViewedAt())).toList();
    }

    @Transactional
    public void clearViews(Long userId) {
        viewRepository.deleteByUserId(userId);
    }

    @Transactional(readOnly = true)
    public List<SearchResponse> searches(Long userId, String kind) {
        requireKind(kind);
        return searchRepository.findByUserIdAndKindOrderByCreatedAtDescIdDesc(userId, kind).stream().map(ActivityService::toResponse).toList();
    }

    @Transactional
    public SearchResponse addSearch(Long userId, SearchRequest request) {
        String kind = request.getKind();
        requireKind(kind);
        UserSearch search = searchRepository.findByUserIdAndKindAndQuery(userId, kind, request.getQuery()).orElse(null);
        if (search == null) {
            if ("SAVED".equals(kind) && searchRepository.countByUserIdAndKind(userId, kind) >= MAX_SAVED) {
                throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ lưu tối đa 10 tìm kiếm");
            }
            search = UserSearch.builder().userId(userId).kind(kind).query(request.getQuery()).build();
        }
        search.setLabel(request.getLabel().trim());
        search.setCreatedAt(LocalDateTime.now());
        search = searchRepository.save(search);
        if ("RECENT".equals(kind)) {
            List<UserSearch> all = searchRepository.findByUserIdAndKindOrderByCreatedAtDescIdDesc(userId, kind);
            if (all.size() > MAX_RECENT) searchRepository.deleteAll(all.subList(MAX_RECENT, all.size()));
        }
        return toResponse(search);
    }

    @Transactional
    public void removeSearch(Long userId, Long id) {
        searchRepository.delete(searchRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new AppException(ErrorCode.NOT_FOUND, "Search not found")));
    }

    private static void requireKind(String kind) {
        if (!"RECENT".equals(kind) && !"SAVED".equals(kind)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Kind must be RECENT or SAVED");
        }
    }

    private static SearchResponse toResponse(UserSearch s) {
        return new SearchResponse(s.getId(), s.getLabel(), s.getQuery(), s.getCreatedAt());
    }
}
