package com.stu.marketplace.identity.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Mã 6 số gửi qua email. Mỗi email chỉ có một dòng cho mỗi mục đích; gửi mã mới là ghi đè mã cũ. */
@Entity
@Table(name = "email_otps", uniqueConstraints = @UniqueConstraint(name = "uk_email_otps_email_purpose", columnNames = {"email", "purpose"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EmailOtp {

    public enum Purpose { SIGNUP, RESET_PASSWORD }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(20)")
    private Purpose purpose;

    @Column(name = "code_hash", nullable = false, columnDefinition = "char(64)")
    private String codeHash;

    /** Số lần đã nhập cho mã hiện tại. */
    @Column(nullable = false)
    private int attempts;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "sent_at", nullable = false)
    private LocalDateTime sentAt;

    /** Số mã đã gửi trong khung 1 giờ bắt đầu từ windowStartedAt. */
    @Column(name = "send_count", nullable = false)
    private int sendCount;

    @Column(name = "window_started_at", nullable = false)
    private LocalDateTime windowStartedAt;
}
