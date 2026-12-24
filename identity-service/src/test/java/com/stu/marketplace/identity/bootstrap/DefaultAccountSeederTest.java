package com.stu.marketplace.identity.bootstrap;

import com.stu.marketplace.identity.entity.Role;
import com.stu.marketplace.identity.entity.User;
import com.stu.marketplace.identity.repository.RoleRepository;
import com.stu.marketplace.identity.repository.StudentDirectoryRepository;
import com.stu.marketplace.identity.repository.UserRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DefaultAccountSeederTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private StudentDirectoryRepository studentDirectoryRepository;

    @InjectMocks
    private DefaultAccountSeeder defaultAccountSeeder;

    @Test
    @DisplayName("Should seed admin and moderator accounts when missing")
    void shouldSeedAdminAndModeratorAccountsWhenMissing() {
        Role adminRole = Role.builder().id(1L).code("ADMIN").name("Quản trị viên").build();
        Role moderatorRole = Role.builder().id(2L).code("MODERATOR").name("Kiểm duyệt viên").build();
        Role studentRole = Role.builder().id(3L).code("STUDENT").name("Sinh viên STU").build();

        when(roleRepository.findByCode("ADMIN")).thenReturn(Optional.of(adminRole));
        when(roleRepository.findByCode("MODERATOR")).thenReturn(Optional.of(moderatorRole));
        when(roleRepository.findByCode("STUDENT")).thenReturn(Optional.of(studentRole));
        when(userRepository.existsByEmail("admin@stu.test")).thenReturn(false);
        when(userRepository.existsByEmail("moderator@stu.test")).thenReturn(false);
        when(passwordEncoder.encode("Admin123!")).thenReturn("encoded-admin-password");
        when(passwordEncoder.encode("Moderator123!")).thenReturn("encoded-moderator-password");

        defaultAccountSeeder.run(new DefaultApplicationArguments());

        verify(userRepository, times(2)).save(any(User.class));
    }
}
