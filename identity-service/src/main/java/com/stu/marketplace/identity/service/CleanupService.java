package com.stu.marketplace.identity.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.identity.client.ListingCleanupClient;
import com.stu.marketplace.identity.entity.AccountAuditLog;
import com.stu.marketplace.identity.entity.CleanupSetting;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/** Dọn dẹp database: xoá hẳn tin ẩn và tài khoản bị khoá vĩnh viễn quá RETENTION_DAYS ngày. */
@Slf4j
@Service
@RequiredArgsConstructor
public class CleanupService {

    static final int RETENTION_DAYS = 30;
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    /** Giây, phút, giờ cố định (nhiều nhất một lần mỗi ngày); ngày, tháng, thứ là một giá trị hoặc *. L là ngày cuối tháng. */
    private static final Pattern CRON = Pattern.compile("0 [0-5]?\\d ([01]?\\d|2[0-3]) (\\*|L|[1-9]|[12]\\d|3[01]) (\\*|[1-9]|1[0-2]) (\\*|MON|TUE|WED|THU|FRI|SAT|SUN)");

    public record DueUser(Long id, String fullName, String email, LocalDateTime lockedAt) {}
    public record Preview(boolean autoEnabled, String cron, LocalDateTime nextRun, List<DueUser> users, JsonNode listings) {}
    public record Result(int users, int listings, int failed) {}

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final StudentVerificationRepository studentVerificationRepository;
    private final AccountAuditLogRepository auditLogRepository;
    private final CleanupSettingRepository settingRepository;
    private final ListingCleanupClient listingClient;
    private final AvatarService avatarService;
    private final TransactionTemplate transaction;

    public Preview preview() {
        List<DueUser> users = userRepository.findDueForCleanup(cutoff()).stream()
                .map(u -> new DueUser(u.getId(), u.getFullName(), u.getEmail(), u.getPermanentlyLockedAt()))
                .toList();
        CleanupSetting setting = setting();
        return new Preview(setting.isAutoEnabled(), setting.getCron(), nextRun(setting), users, listingClient.dueListings(userRepository.findTemporarilyLockedIds()));
    }

    public void setAuto(boolean enabled, String cron, Long adminId, String adminEmail) {
        CleanupSetting setting = new CleanupSetting(CleanupSetting.ID, enabled, cron, LocalDateTime.now(ZONE));
        // Ngày không tồn tại (30/2) thì không bao giờ có lần kế tiếp.
        if (!CRON.matcher(cron).matches() || nextRun(setting) == null) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Lịch dọn dẹp không hợp lệ.");
        }
        settingRepository.save(setting);
        audit(adminId, adminEmail, "CLEANUP_AUTO", enabled
                ? "Bật tự động dọn dẹp dữ liệu, lần tới " + nextRun(setting).format(DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy"))
                : "Tắt tự động dọn dẹp dữ liệu");
    }

    @Scheduled(initialDelay = 1, fixedDelay = 1, timeUnit = TimeUnit.MINUTES)
    void runAutomatically() {
        runIfDue(LocalDateTime.now(ZONE));
    }

    /** Máy tắt đúng giờ hẹn thì chạy khi bật lại; dịch vụ tin đăng lỗi thì phút sau thử lại. */
    void runIfDue(LocalDateTime now) {
        CleanupSetting setting = setting();
        if (!setting.isAutoEnabled() || nextRun(setting).isAfter(now)) return;
        try {
            run(null, "Hệ thống");
        } catch (AppException ex) {
            return; // ListingCleanupClient đã ghi log
        }
        setting.setLastAutoAt(now);
        settingRepository.save(setting);
    }

    public Result run(Long adminId, String adminEmail) {
        int listings = listingClient.purgeHiddenListings(userRepository.findTemporarilyLockedIds());
        int users = 0, failed = 0;
        for (User due : userRepository.findDueForCleanup(cutoff())) {
            try {
                Integer removed = transaction.execute(tx -> purgeUser(due.getId()));
                if (removed == null) continue; // vừa được mở khoá
                avatarService.deleteIfStored(due.getAvatarUrl());
                listings += removed;
                users++;
            } catch (RuntimeException ex) {
                failed++;
                log.warn("Không dọn được tài khoản {}: {}", due.getId(), ex.getMessage());
            }
        }
        audit(adminId, adminEmail, "DATABASE_CLEANUP", String.format("Xoá khỏi database %d tài khoản, %d tin đăng%s",
                users, listings, failed > 0 ? ", " + failed + " tài khoản lỗi" : ""));
        return new Result(users, listings, failed);
    }

    /** Gọi listing-service sau cùng: lỗi ở đó thì tài khoản cũng không bị xoá. */
    private Integer purgeUser(Long id) {
        User user = userRepository.lockForCleanup(id, cutoff()).orElse(null);
        if (user == null) return null;
        refreshTokenRepository.deleteAllOfUser(id);
        passwordResetTokenRepository.deleteAllOfUser(id);
        studentVerificationRepository.deleteAllOfUser(id);
        userRepository.delete(user);
        userRepository.flush();
        return listingClient.purgeListingsOf(id);
    }

    private static LocalDateTime nextRun(CleanupSetting setting) {
        return CronExpression.parse(setting.getCron()).next(setting.getLastAutoAt());
    }

    /** Chưa đặt lịch: 02:00 hằng ngày, tính từ bây giờ. */
    private CleanupSetting setting() {
        CleanupSetting setting = settingRepository.findById(CleanupSetting.ID).orElseGet(() -> new CleanupSetting(CleanupSetting.ID, false, null, null));
        if (setting.getCron() == null) {
            setting.setCron("0 0 2 * * *");
            setting.setLastAutoAt(LocalDateTime.now(ZONE));
            settingRepository.save(setting);
        }
        return setting;
    }

    private void audit(Long actorId, String actorEmail, String action, String details) {
        auditLogRepository.save(AccountAuditLog.builder()
                .actorId(actorId).actorEmail(actorEmail).actorRole(actorId == null ? "SYSTEM" : "ADMIN")
                .actionType(action).details(details).build());
    }

    private static LocalDateTime cutoff() {
        return LocalDateTime.now().minusDays(RETENTION_DAYS);
    }
}
