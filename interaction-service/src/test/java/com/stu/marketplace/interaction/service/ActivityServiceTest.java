package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.interaction.dto.SearchRequest;
import com.stu.marketplace.interaction.dto.ViewRequest;
import com.stu.marketplace.interaction.entity.ListingView;
import com.stu.marketplace.interaction.entity.UserSearch;
import com.stu.marketplace.interaction.dto.ListingStatsResponse;
import com.stu.marketplace.interaction.repository.ConversationRepository;
import com.stu.marketplace.interaction.repository.ListingViewRepository;
import com.stu.marketplace.interaction.repository.UserSearchRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.stream.LongStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ActivityServiceTest {

    @Mock
    private ListingViewRepository viewRepository;

    @Mock
    private UserSearchRepository searchRepository;

    @Mock
    private ConversationRepository conversationRepository;

    @InjectMocks
    private ActivityService activityService;

    private static List<ListingView> views(int n) {
        return LongStream.rangeClosed(1, n).mapToObj(i -> ListingView.builder().id(i).userId(10L).listingId(i).build()).toList();
    }

    private static List<UserSearch> searches(String kind, int n) {
        return LongStream.rangeClosed(1, n).mapToObj(i -> UserSearch.builder().id(i).userId(10L).kind(kind).query("q" + i).label("l").build()).toList();
    }

    @Test
    void recordView_updatesExistingRowInsteadOfDuplicating() {
        ListingView existing = ListingView.builder().id(5L).userId(10L).listingId(100L).build();
        when(viewRepository.findByUserIdAndListingId(10L, 100L)).thenReturn(Optional.of(existing));
        when(viewRepository.findByUserIdOrderByViewedAtDescIdDesc(10L)).thenReturn(List.of(existing));

        activityService.recordView(10L, new ViewRequest(100L, 3L));

        verify(viewRepository).save(existing);
        assertThat(existing.getViewedAt()).isNotNull();
        assertThat(existing.getCategoryId()).isEqualTo(3L);
        verify(viewRepository, never()).deleteAll(any());
    }

    @Test
    void recordView_keepsOnly30Newest() {
        List<ListingView> all = views(31);
        when(viewRepository.findByUserIdAndListingId(10L, 1L)).thenReturn(Optional.empty());
        when(viewRepository.findByUserIdOrderByViewedAtDescIdDesc(10L)).thenReturn(all);

        activityService.recordView(10L, new ViewRequest(1L, null));

        verify(viewRepository).deleteAll(List.of(all.get(30)));
    }

    @Test
    void addRecent_keepsOnly5Newest() {
        List<UserSearch> all = searches("RECENT", 6);
        when(searchRepository.findByUserIdAndKindAndQuery(10L, "RECENT", "keyword=laptop")).thenReturn(Optional.empty());
        when(searchRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(searchRepository.findByUserIdAndKindOrderByCreatedAtDescIdDesc(10L, "RECENT")).thenReturn(all);

        activityService.addSearch(10L, new SearchRequest("RECENT", "laptop", "keyword=laptop"));

        verify(searchRepository).deleteAll(List.of(all.get(5)));
    }

    @Test
    void addSaved_duplicateQueryOnlyRefreshesTime_evenAtLimit() {
        UserSearch existing = UserSearch.builder().id(7L).userId(10L).kind("SAVED").query("keyword=laptop").label("old").build();
        when(searchRepository.findByUserIdAndKindAndQuery(10L, "SAVED", "keyword=laptop")).thenReturn(Optional.of(existing));
        when(searchRepository.save(existing)).thenReturn(existing);

        assertThat(activityService.addSearch(10L, new SearchRequest("SAVED", "laptop", "keyword=laptop")).id()).isEqualTo(7L);
        assertThat(existing.getCreatedAt()).isNotNull();
        verify(searchRepository, never()).countByUserIdAndKind(any(), any());
    }

    @Test
    void addSaved_eleventhIsRejectedWithoutDeletingOld() {
        when(searchRepository.findByUserIdAndKindAndQuery(10L, "SAVED", "keyword=new")).thenReturn(Optional.empty());
        when(searchRepository.countByUserIdAndKind(10L, "SAVED")).thenReturn(10L);

        assertThatThrownBy(() -> activityService.addSearch(10L, new SearchRequest("SAVED", "new", "keyword=new")))
                .isInstanceOf(AppException.class).hasMessageContaining("tối đa 10");
        verify(searchRepository, never()).save(any());
        verify(searchRepository, never()).deleteAll(any());
    }

    @Test
    void removeSearch_ofAnotherUserIs404() {
        when(searchRepository.findByIdAndUserId(7L, 10L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> activityService.removeSearch(10L, 7L))
                .isInstanceOfSatisfying(AppException.class, e -> assertThat(e.getErrorCode()).isEqualTo(ErrorCode.NOT_FOUND));
        verify(searchRepository, never()).delete(any());
    }

    @Test
    void searches_rejectsUnknownKind() {
        assertThatThrownBy(() -> activityService.searches(10L, "OTHER")).isInstanceOf(AppException.class);
    }

    @Test
    void listingStatsCountsViewsAndChatsPerListingWithZeroDefaults() {
        when(viewRepository.countByListingIds(any())).thenReturn(List.<Object[]>of(new Object[]{1L, 4L}));
        when(conversationRepository.countByListingIds(any())).thenReturn(List.<Object[]>of(new Object[]{1L, 2L}, new Object[]{2L, 1L}));

        assertThat(activityService.listingStats(List.of(1L, 2L, 1L, 3L))).containsExactly(
                new ListingStatsResponse(1L, 4, 2), new ListingStatsResponse(2L, 0, 1), new ListingStatsResponse(3L, 0, 0));
    }

    @Test
    void listingStatsRejectsMoreThanFiftyIdsOrNone() {
        List<Long> tooMany = LongStream.rangeClosed(1, 51).boxed().toList();
        assertThatThrownBy(() -> activityService.listingStats(tooMany)).isInstanceOf(AppException.class);
        assertThatThrownBy(() -> activityService.listingStats(List.of())).isInstanceOf(AppException.class);
        verifyNoInteractions(conversationRepository);
    }
}
