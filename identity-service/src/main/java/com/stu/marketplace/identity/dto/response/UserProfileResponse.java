package com.stu.marketplace.identity.dto.response;

import com.stu.marketplace.identity.entity.AccountStatus;
import com.stu.marketplace.identity.entity.VerificationStatus;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Set;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserProfileResponse {

    private Long id;
    private String email;
    private String studentCode;
    private String fullName;
    private String phone;
    private String avatarUrl;
    private String faculty;
    private String bio;
    private String handle;
    private LocalDateTime handleChangedAt;
    private boolean showPhone;
    private String citizenId;
    private LocalDate birthDate;
    private String permanentAddress;
    private VerificationStatus verificationStatus;
    private AccountStatus accountStatus;
    private LocalDateTime lockedUntil;
    private LocalDateTime verifiedAt;
    private LocalDateTime createdAt;
    private Set<String> roles;
}
