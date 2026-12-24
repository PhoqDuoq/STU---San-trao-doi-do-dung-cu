package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.client.ListingCleanupClient;
import com.stu.marketplace.identity.entity.CleanupSetting;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class CleanupServiceTest {

    private final UserRepository users = mock();
    private final AccountAuditLogRepository logs = mock();
    private final CleanupSettingRepository settings = mock();
    private final ListingCleanupClient listings = mock();
    private final TransactionTemplate tx = new TransactionTemplate(mock());
    private final CleanupService service = new CleanupService(users, mock(), mock(), mock(), logs, settings, listings, mock(), tx);

    @BeforeEach
    void setUp() {
        List<User> due = List.of(User.builder().id(1L).build(), User.builder().id(2L).build(), User.builder().id(3L).build());
        when(users.findDueForCleanup(any())).thenReturn(due);
        due.forEach(u -> when(users.lockForCleanup(eq(u.getId()), any())).thenReturn(Optional.of(u)));
        when(listings.purgeHiddenListings(any())).thenReturn(4);
    }

    @Test
    @DisplayName("Bỏ qua tài khoản vừa mở khoá, một tài khoản lỗi không chặn tài khoản khác")
    void run_skipsUnlockedAndCountsFailures() {
        when(users.lockForCleanup(eq(1L), any())).thenReturn(Optional.empty());
        when(listings.purgeListingsOf(2L)).thenThrow(new AppException(ErrorCode.SERVICE_UNAVAILABLE));
        when(listings.purgeListingsOf(3L)).thenReturn(2);

        assertEquals(new CleanupService.Result(1, 6, 1), service.run(9L, "admin@stu.test"));
        verify(listings, never()).purgeListingsOf(1L);
        verify(logs).save(argThat(l -> "DATABASE_CLEANUP".equals(l.getActionType()) && "ADMIN".equals(l.getActorRole())));
    }

    @Test
    @DisplayName("Không gọi được dịch vụ tin đăng thì không xoá tài khoản nào")
    void run_listingServiceDown_deletesNothing() {
        when(listings.purgeHiddenListings(any())).thenThrow(new AppException(ErrorCode.SERVICE_UNAVAILABLE));
        assertThrows(AppException.class, () -> service.run(9L, "admin@stu.test"));
        verify(users, never()).delete(any());
    }

    @Test
    @DisplayName("Tự động dọn: chỉ khi đã bật và tới lịch, mỗi lịch một lần, lỗi thì thử lại, máy tắt thì chạy bù")
    void auto_followsSchedule() {
        LocalDateTime due = LocalDateTime.parse("2027-01-05T14:30:00");
        CleanupSetting setting = new CleanupSetting(1L, false, "0 30 14 5 * *", LocalDateTime.parse("2026-12-22T10:00:00"));
        when(settings.findById(CleanupSetting.ID)).thenReturn(Optional.of(setting));
        service.runIfDue(due);
        setting.setAutoEnabled(true);
        service.runIfDue(due.minusMinutes(1));
        verifyNoInteractions(listings);

        reset(listings);
        when(listings.purgeHiddenListings(any())).thenThrow(new AppException(ErrorCode.SERVICE_UNAVAILABLE)).thenReturn(0);
        service.runIfDue(due);
        service.runIfDue(due.plusMinutes(1));
        service.runIfDue(due.plusMinutes(2));
        verify(listings, times(2)).purgeHiddenListings(any());
        service.runIfDue(due.plusMonths(1).plusDays(3)); // tắt máy đúng ngày 5/2
        verify(listings, times(3)).purgeHiddenListings(any());
    }

    @Test
    @DisplayName("Đặt lịch: nhận ngày, thứ, tháng, cuối tháng; từ chối ngày không có thật và lịch chạy liên tục")
    void setAuto_validatesSchedule() {
        for (String cron : List.of("0 0 2 * * *", "0 30 14 L * *", "0 0 2 31 12 *", "0 5 23 * * MON")) service.setAuto(true, cron, 9L, "a@stu.test");
        verify(settings, times(4)).save(any());
        for (String cron : List.of("0 0 2 30 2 *", "* * * * * *", "0 */5 * * * *", "0 0 24 * * *", "x"))
            assertEquals(ErrorCode.BAD_REQUEST, assertThrows(AppException.class, () -> service.setAuto(true, cron, 9L, "a@stu.test")).getErrorCode());
        verify(settings, times(4)).save(any());
    }
}
