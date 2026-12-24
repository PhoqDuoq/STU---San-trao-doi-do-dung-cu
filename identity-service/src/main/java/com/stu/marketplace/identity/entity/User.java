package com.stu.marketplace.identity.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "student_code", unique = true, length = 32)
    private String studentCode;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Column(nullable = false, length = 20)
    private String phone;

    @Column(name = "avatar_url", length = 500)
    private String avatarUrl;

    @Column(length = 100)
    private String faculty;

    @Column(length = 500)
    private String bio;

    /** Cho người khác thấy số điện thoại trên hồ sơ công khai. */
    @Column(name = "show_phone", nullable = false)
    @Builder.Default
    private boolean showPhone = false;

    @Column(length = 30, unique = true)
    private String handle;

    @Column(name = "handle_changed_at")
    private LocalDateTime handleChangedAt;

    /** Thời điểm chủ tài khoản tự ngừng hoạt động (accountStatus = DELETED). */
    @Column(name = "deactivated_at")
    private LocalDateTime deactivatedAt;

    /** Tuỳ biến giao diện của riêng người dùng (hiện là khu vực admin), JSON do frontend đọc; server chỉ kiểm tra là object và độ dài. */
    @Column(name = "ui_prefs", length = 2000)
    private String uiPrefs;

    /** Thời điểm bị khoá vĩnh viễn; dọn dẹp chỉ xoá tài khoản có giá trị này. Khoá thường thì null. */
    @Column(name = "permanently_locked_at")
    private LocalDateTime permanentlyLockedAt;

    /** Khoá tạm: hết thời điểm này thì tác vụ định kỳ tự mở khoá. null = không tự mở. */
    @Column(name = "locked_until")
    private LocalDateTime lockedUntil;

    @Column(name = "citizen_id", nullable = false, length = 20)
    private String citizenId;

    @Column(name = "birth_date", nullable = false)
    private LocalDate birthDate;

    @Column(name = "permanent_address", nullable = false, length = 500)
    private String permanentAddress;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    @Builder.Default
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_status", nullable = false, length = 20)
    @Builder.Default
    private AccountStatus accountStatus = AccountStatus.ACTIVE;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    /** Lần đăng nhập/refresh token gần nhất; dùng cho "Hoạt động X trước" trên hồ sơ công khai. */
    @Column(name = "last_active_at")
    private LocalDateTime lastActiveAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    @Builder.Default
    private LocalDateTime updatedAt = LocalDateTime.now();

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
            name = "user_roles",
            joinColumns = @JoinColumn(name = "user_id"),
            inverseJoinColumns = @JoinColumn(name = "role_id")
    )
    @Builder.Default
    private Set<Role> roles = new HashSet<>();

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (updatedAt == null) {
            updatedAt = LocalDateTime.now();
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
