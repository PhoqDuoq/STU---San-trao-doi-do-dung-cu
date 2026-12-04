package com.stu.marketplace.identity.bootstrap;

import com.stu.marketplace.identity.entity.AccountStatus;
import com.stu.marketplace.identity.entity.Role;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.entity.VerificationStatus;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class DefaultAccountSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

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
                .verificationStatus(VerificationStatus.VERIFIED)
                .accountStatus(AccountStatus.ACTIVE)
                .roles(Set.of(role))
                .build();

        userRepository.save(user);
    }
}
