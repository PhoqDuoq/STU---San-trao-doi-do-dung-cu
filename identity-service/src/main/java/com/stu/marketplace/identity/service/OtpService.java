package com.stu.marketplace.identity.service;

import com.stu.marketplace.identity.entity.EmailOtp;
import com.stu.marketplace.identity.entity.EmailOtp.Purpose;
import com.stu.marketplace.identity.repository.EmailOtpRepository;
import com.stu.marketplace.identity.service.EmailService.EmailDispatchResult;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;

/** Tạo, gửi và kiểm tra mã 6 số cho đăng ký và quên mật khẩu. */
// shortcut: chỉ giới hạn theo từng email, chưa giới hạn theo IP; thêm ở gateway khi mở ra Internet.
@Service
public class OtpService {

    static final int VALID_MINUTES = 10;
    static final int MAX_ATTEMPTS = 5;
    static final int RESEND_SECONDS = 60;
    static final int MAX_SENDS_PER_HOUR = 5;

    private static final SecureRandom RANDOM = new SecureRandom();

    private final EmailOtpRepository otpRepository;
    private final EmailService emailService;
    private final SecretKeySpec hashKey;

    public OtpService(EmailOtpRepository otpRepository, EmailService emailService, @Value("${jwt.secret}") String secret) {
        this.otpRepository = otpRepository;
        this.emailService = emailService;
        this.hashKey = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    /** Chạy ngoài transaction của nơi gọi để không giữ kết nối DB trong lúc chờ máy chủ email. */
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public EmailDispatchResult send(String email, Purpose purpose) {
        LocalDateTime now = LocalDateTime.now();
        EmailOtp otp = otpRepository.findByEmailAndPurpose(email, purpose)
                .orElseGet(() -> EmailOtp.builder().email(email).purpose(purpose).windowStartedAt(now).build());
        if (otp.getSentAt() != null && otp.getSentAt().isAfter(now.minusSeconds(RESEND_SECONDS))) {
            return new EmailDispatchResult(true, "Mã vừa được gửi. Hãy kiểm tra email, hoặc chờ 1 phút để nhận mã mới.");
        }
        if (otp.getWindowStartedAt().isBefore(now.minusHours(1))) {
            otp.setWindowStartedAt(now);
            otp.setSendCount(0);
        }
        if (otp.getSendCount() >= MAX_SENDS_PER_HOUR) {
            return new EmailDispatchResult(false, "Bạn đã yêu cầu quá nhiều mã. Hãy thử lại sau 1 giờ.");
        }

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        otp.setCodeHash(hash(email, purpose, code));
        otp.setAttempts(0);
        otp.setExpiresAt(now.plusMinutes(VALID_MINUTES));
        otp.setSentAt(now);
        otp.setSendCount(otp.getSendCount() + 1);
        try {
            otp = otpRepository.save(otp);
        } catch (DataIntegrityViolationException e) {
            // Hai yêu cầu đầu tiên của cùng email tới cùng lúc: yêu cầu kia đã gửi mã.
            return new EmailDispatchResult(true, "Mã vừa được gửi. Hãy kiểm tra email.");
        }

        EmailDispatchResult result = emailService.sendOtpEmail(email, purpose, code, VALID_MINUTES);
        if (!result.sent()) {
            // Email chưa đi: không tính lượt và cho gửi lại ngay.
            otp.setSentAt(now.minusSeconds(RESEND_SECONDS));
            otp.setSendCount(otp.getSendCount() - 1);
            otpRepository.save(otp);
        }
        return result;
    }

    /** Transaction riêng: nơi gọi có rollback vì mã sai thì lượt nhập vẫn bị trừ. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean consume(String email, Purpose purpose, String code) {
        return otpRepository.useAttempt(email, purpose, MAX_ATTEMPTS, LocalDateTime.now()) == 1
                && otpRepository.deleteMatching(email, purpose, hash(email, purpose, code)) == 1;
    }

    /** Mã 6 số băm thường sẽ dò ngược được ngay nếu lộ DB, nên băm kèm khoá bí mật của server. */
    private String hash(String email, Purpose purpose, String code) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(hashKey);
            return HexFormat.of().formatHex(mac.doFinal(("otp|" + purpose + "|" + email + "|" + code).getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
