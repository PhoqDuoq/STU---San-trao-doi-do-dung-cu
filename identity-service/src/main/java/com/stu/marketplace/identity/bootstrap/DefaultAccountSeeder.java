package com.stu.marketplace.identity.bootstrap;

import com.stu.marketplace.identity.entity.AccountStatus;
import com.stu.marketplace.identity.entity.Role;
import com.stu.marketplace.identity.entity.StudentDirectoryEntry;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.entity.VerificationStatus;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.StudentDirectoryRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

/** Khi khởi động: tạo tài khoản mặc định và danh bạ sinh viên mẫu nếu chưa có. */
@Slf4j
@Component
@RequiredArgsConstructor
public class DefaultAccountSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final StudentDirectoryRepository studentDirectoryRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        seedRoleIfMissing("STUDENT", "Sinh viên STU");
        seedRoleIfMissing("MODERATOR", "Kiểm duyệt viên");
        seedRoleIfMissing("ADMIN", "Quản trị viên");

        createAccountIfMissing(
                "admin@stu.test",
                "Admin STU",
                "Admin123!",
                "ADMIN"
        );

        createAccountIfMissing(
                "moderator@stu.test",
                "Moderator STU",
                "Moderator123!",
                "MODERATOR"
        );

        // Sinh viên mẫu để thử đăng ký; danh sách thật do phòng CTSV nhập vào bảng student_directory.
        if (studentDirectoryRepository.count() == 0) {
            studentDirectoryRepository.saveAll(List.of(
                    new StudentDirectoryEntry("DH52200001", "Nguyễn Minh Khang"),
                    new StudentDirectoryEntry("DH52200002", "Lê Thanh Bình"),
                    new StudentDirectoryEntry("DH52200003", "Phạm Bảo Chi")));
        }

        log.info("Default seed accounts ensured: admin@stu.test, moderator@stu.test");
    }

    private void seedRoleIfMissing(String code, String name) {
        roleRepository.findByCode(code).orElseGet(() -> roleRepository.save(Role.builder()
                .code(code)
                .name(name)
                .build()));
    }

    private void createAccountIfMissing(String email, String fullName, String rawPassword, String roleCode) {
        if (userRepository.existsByEmail(email)) {
            return;
        }

        Role role = roleRepository.findByCode(roleCode)
                .orElseThrow(() -> new IllegalStateException("Role not found: " + roleCode));

        User user = User.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(rawPassword))
                .fullName(fullName)
                .studentCode(null)
                // Thông tin cá nhân giả cho tài khoản mẫu; các cột này bắt buộc.
                .phone("0900000000")
                .birthDate(LocalDate.of(2000, 1, 1))
                .citizenId("000000000000")
                .permanentAddress("Dữ liệu mẫu")
                .verificationStatus(VerificationStatus.VERIFIED)
                .accountStatus(AccountStatus.ACTIVE)
                .roles(Set.of(role))
                .build();

        userRepository.save(user);
    }
}
