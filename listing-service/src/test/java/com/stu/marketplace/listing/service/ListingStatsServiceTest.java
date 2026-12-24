package com.stu.marketplace.listing.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.listing.dto.ListingStatsResponse;
import com.stu.marketplace.listing.entity.Category;
import com.stu.marketplace.listing.entity.ListingStatus;
import com.stu.marketplace.listing.repository.CategoryRepository;
import com.stu.marketplace.listing.repository.ListingRepository;
import com.stu.marketplace.listing.repository.ListingStatusHistoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ListingStatsServiceTest {

    @Mock ListingRepository listingRepository;
    @Mock ListingStatusHistoryRepository historyRepository;
    @Mock CategoryRepository categoryRepository;

    @Test
    void rejectsDaysOutside7_14_30() {
        ListingStatsService service = new ListingStatsService(listingRepository, historyRepository, categoryRepository);
        for (int days : new int[]{0, 5, 15, 31, -7}) {
            AppException ex = assertThrows(AppException.class, () -> service.stats(days));
            assertEquals(ErrorCode.BAD_REQUEST, ex.getErrorCode());
        }
        verifyNoInteractions(listingRepository, historyRepository);
    }

    @Test
    void rollsChildrenIntoParentAndFillsEmptyDaysWithZero() {
        Category books = Category.builder().id(1L).name("Sách").isActive(true).build();
        Category novels = Category.builder().id(2L).name("Tiểu thuyết").parent(books).isActive(true).build();
        Category tools = Category.builder().id(3L).name("Dụng cụ").isActive(true).build();
        when(categoryRepository.findAll()).thenReturn(List.of(books, novels, tools));
        when(listingRepository.countGroupByStatus()).thenReturn(List.<Object[]>of(new Object[]{ListingStatus.PUBLISHED, 5L}));
        when(listingRepository.countByCategoryWithStatus(ListingStatus.PUBLISHED))
                .thenReturn(List.of(new Object[]{1L, 2L}, new Object[]{2L, 3L}));
        when(listingRepository.countBySeller(ListingStatus.REMOVED)).thenReturn(List.<Object[]>of(new Object[]{10L, 4L}));
        LocalDate today = LocalDate.now();
        when(historyRepository.countReviewsByDay(any())).thenReturn(List.of(
                new Object[]{today, "PUBLISHED", 2L}, new Object[]{today, "REJECTED", 1L}));
        LocalDateTime last = LocalDateTime.now();
        when(historyRepository.countReviewsByActor(any())).thenReturn(List.<Object[]>of(new Object[]{9L, 3L, last}));
        when(historyRepository.countReviewsByCategory(any())).thenReturn(List.of(
                new Object[]{2L, "PUBLISHED", 2L}, new Object[]{1L, "REJECTED", 1L}));

        ListingStatsResponse r = new ListingStatsService(listingRepository, historyRepository, categoryRepository).stats(7);

        assertEquals(5L, r.byStatus().get("PUBLISHED"));
        assertEquals(0L, r.byStatus().get("SOLD"));
        assertEquals(2, r.byCategory().size(), "chỉ danh mục gốc");
        assertEquals(1L, r.byCategory().get(0).categoryId());
        assertEquals(5L, r.byCategory().get(0).count(), "2 tin của gốc + 3 tin của con");
        assertEquals(0L, r.byCategory().get(1).count());
        assertEquals(7, r.daily().size());
        assertEquals(today.minusDays(6), r.daily().get(0).date());
        assertEquals(0L, r.daily().get(0).approved() + r.daily().get(0).rejected());
        assertEquals(2L, r.daily().get(6).approved());
        assertEquals(1L, r.daily().get(6).rejected());
        assertEquals(3L, r.byModerator().get(0).reviewed());
        assertEquals(last, r.byModerator().get(0).lastReviewedAt());
        assertEquals(1, r.approvalByCategory().size());
        assertEquals(2L, r.approvalByCategory().get(0).approved());
        assertEquals(1L, r.approvalByCategory().get(0).rejected());
        verify(historyRepository).countReviewsByDay(today.minusDays(6).atStartOfDay());
    }
}
