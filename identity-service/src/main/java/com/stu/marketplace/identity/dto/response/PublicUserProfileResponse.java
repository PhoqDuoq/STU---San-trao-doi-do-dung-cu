package com.stu.marketplace.identity.dto.response;

import com.stu.marketplace.identity.entity.VerificationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Hồ sơ công khai: không bao giờ có email, MSSV, CCCD, địa chỉ.
 * phone chỉ có khi chủ tài khoản bật showPhone và tài khoản còn hoạt động.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PublicUserProfileResponse {

    private Long id;
    private String fullName;
    private String avatarUrl;
    private String department;
    private String faculty;
    private String bio;
    private String handle;
    private String phone;
    /** false khi tài khoản không còn hoạt động; không lộ trạng thái chi tiết. */
    private boolean active;
    private VerificationStatus verificationStatus;
    private boolean isStudentVerified;
    private LocalDateTime createdAt;
    private LocalDateTime lastActiveAt;
}
