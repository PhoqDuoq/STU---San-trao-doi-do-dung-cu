package com.stu.marketplace.identity.service;

import com.stu.marketplace.identity.entity.EmailOtp;
import com.stu.marketplace.identity.entity.EmailOtp.Purpose;
import com.stu.marketplace.identity.repository.EmailOtpRepository;
import com.stu.marketplace.identity.service.EmailService.EmailDispatchResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class OtpServiceTest {

    private static final String EMAIL = "dh52001234@student.stu.edu.vn";

    private final EmailOtpRepository repository = mock();
    private final EmailService emailService = mock();
    private final OtpService service = new OtpService(repository, emailService, "test-secret-test-secret-test-secret");
    private EmailOtp saved;

    @BeforeEach
    void setUp() {
        when(repository.save(any())).thenAnswer(call -> saved = call.getArgument(0));
        when(repository.findByEmailAndPurpose(EMAIL, Purpose.SIGNUP)).thenAnswer(call -> Optional.ofNullable(saved));
        when(emailService.sendOtpEmail(any(), any(), any(), anyInt())).thenReturn(new EmailDispatchResult(true, "sent"));
    }

    @Test
    @DisplayName("Sends a 6-digit code, stores only its keyed hash, and consumes with that same hash")
    void sendsAndConsumes() {
        assertTrue(service.send(EMAIL, Purpose.SIGNUP).sent());
        ArgumentCaptor<String> code = ArgumentCaptor.forClass(String.class);
        verify(emailService).sendOtpEmail(eq(EMAIL), eq(Purpose.SIGNUP), code.capture(), eq(10));
        assertTrue(code.getValue().matches("[0-9]{6}"));
        assertTrue(saved.getCodeHash().matches("[0-9a-f]{64}"));

        when(repository.useAttempt(eq(EMAIL), any(), eq(5), any())).thenReturn(1);
        when(repository.deleteMatching(EMAIL, Purpose.SIGNUP, saved.getCodeHash())).thenReturn(1);
        assertTrue(service.consume(EMAIL, Purpose.SIGNUP, code.getValue()));
        assertFalse(service.consume(EMAIL, Purpose.RESET_PASSWORD, code.getValue()), "mã đăng ký không dùng được để đặt lại mật khẩu");
        assertFalse(service.consume(EMAIL, Purpose.SIGNUP, code.getValue().equals("000000") ? "000001" : "000000"));
    }

    @Test
    @DisplayName("Expired or exhausted code is refused without comparing the code")
    void refusesWithoutAttemptsLeft() {
        when(repository.useAttempt(any(), any(), anyInt(), any())).thenReturn(0);
        assertFalse(service.consume(EMAIL, Purpose.SIGNUP, "123456"));
        verify(repository, never()).deleteMatching(any(), any(), any());
    }

    @Test
    @DisplayName("Waits 60 seconds between codes, and resets attempts with each new code")
    void cooldown() {
        service.send(EMAIL, Purpose.SIGNUP);
        service.send(EMAIL, Purpose.SIGNUP);
        verify(emailService, times(1)).sendOtpEmail(any(), any(), any(), anyInt());

        saved.setAttempts(5);
        saved.setSentAt(LocalDateTime.now().minusSeconds(61));
        service.send(EMAIL, Purpose.SIGNUP);
        verify(emailService, times(2)).sendOtpEmail(any(), any(), any(), anyInt());
        assertEquals(0, saved.getAttempts());
    }

    @Test
    @DisplayName("At most 5 codes per hour; the count restarts in the next hour")
    void hourlyLimit() {
        for (int i = 0; i < 5; i++) {
            assertTrue(service.send(EMAIL, Purpose.SIGNUP).sent());
            saved.setSentAt(LocalDateTime.now().minusSeconds(61));
        }
        assertFalse(service.send(EMAIL, Purpose.SIGNUP).sent());

        saved.setWindowStartedAt(LocalDateTime.now().minusMinutes(61));
        assertTrue(service.send(EMAIL, Purpose.SIGNUP).sent());
        assertEquals(1, saved.getSendCount());
    }

    @Test
    @DisplayName("A failed email neither counts nor starts the wait")
    void failedEmailCanBeRetried() {
        when(emailService.sendOtpEmail(any(), any(), any(), anyInt())).thenReturn(new EmailDispatchResult(false, "down"));
        assertFalse(service.send(EMAIL, Purpose.SIGNUP).sent());
        assertEquals(0, saved.getSendCount());
        service.send(EMAIL, Purpose.SIGNUP);
        verify(emailService, times(2)).sendOtpEmail(any(), any(), any(), anyInt());
    }
}
