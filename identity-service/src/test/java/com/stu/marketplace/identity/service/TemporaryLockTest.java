package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.entity.AccountAuditLog;
import com.stu.marketplace.identity.entity.AccountStatus;
import com.stu.marketplace.identity.entity.Role;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.repository.AccountAuditLogRepository;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TemporaryLockTest {

    @Mock UserRepository userRepository;
    @Mock RoleRepository roleRepository;
    @Mock AccountAuditLogRepository auditLogRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock AuthService authService;
    @InjectMocks AccountManagementService service;

    private User student;

    @BeforeEach
    void setUp() {
        student = User.builder().id(5L).email("sv@stu.edu.vn").fullName("Sinh Viên").accountStatus(AccountStatus.ACTIVE)
                .roles(new HashSet<>(Set.of(Role.builder().code("STUDENT").build()))).build();
        when(userRepository.findById(5L)).thenReturn(Optional.of(student));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
        when(authService.mapToProfileResponse(any())).thenReturn(new UserProfileResponse());
    }

    @Test
    void sevenDayLockSetsExpiryAndReleasesWhenDue() {
        service.toggleUserStatus(5L, false, "Spam", false, 7, 1L, "mod@stu.test");
        assertEquals(AccountStatus.LOCKED, student.getAccountStatus());
        assertTrue(student.getLockedUntil().isAfter(LocalDateTime.now().plusDays(6)));
        assertNull(student.getPermanentlyLockedAt());

        student.setLockedUntil(LocalDateTime.now().minusMinutes(1)); // đã quá hạn
        when(userRepository.findExpiredTemporaryLocks(any())).thenReturn(List.of(student));
        assertEquals(1, service.releaseExpiredLocks());
        assertEquals(AccountStatus.ACTIVE, student.getAccountStatus());
        assertNull(student.getLockedUntil());
        verify(auditLogRepository).save(argThat((AccountAuditLog l) -> "LOCK_EXPIRED".equals(l.getActionType()) && l.getTargetUserId() == 5L));
    }

    @Test
    void permanentAndOpenEndedLocksNeverGetAnExpiry() {
        service.toggleUserStatus(5L, false, "Lừa đảo", true, null, 1L, "admin@stu.test");
        assertNull(student.getLockedUntil()); // truy vấn hết hạn chỉ khớp locked_until <= now, nên không bị mở
        assertNotNull(student.getPermanentlyLockedAt());

        student.setAccountStatus(AccountStatus.ACTIVE);
        service.toggleUserStatus(5L, false, "Tạm dừng", false, null, 1L, "admin@stu.test");
        assertNull(student.getLockedUntil());
    }

    @Test
    void unlockOrRelockResetsExpiry() {
        service.toggleUserStatus(5L, false, "Spam", false, 7, 1L, "mod@stu.test");
        service.toggleUserStatus(5L, true, "Mở", false, null, 1L, "mod@stu.test");
        assertNull(student.getLockedUntil());
        service.toggleUserStatus(5L, false, "Lại", true, null, 1L, "mod@stu.test");
        assertNull(student.getLockedUntil());
    }

    @Test
    void daysMustBeOneToNinetyAndNotPermanent() {
        assertThrows(AppException.class, () -> service.toggleUserStatus(5L, false, "x", false, 0, 1L, "m"));
        assertThrows(AppException.class, () -> service.toggleUserStatus(5L, false, "x", false, 91, 1L, "m"));
        assertThrows(AppException.class, () -> service.toggleUserStatus(5L, false, "x", true, 7, 1L, "m"));
        assertEquals(AccountStatus.ACTIVE, student.getAccountStatus());
    }
}
