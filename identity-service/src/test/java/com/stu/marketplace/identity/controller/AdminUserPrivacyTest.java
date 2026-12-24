package com.stu.marketplace.identity.controller;

import com.stu.marketplace.identity.client.ListingCleanupClient;
import com.stu.marketplace.identity.dto.response.UserProfileResponse;
import com.stu.marketplace.identity.security.UserPrincipal;
import com.stu.marketplace.identity.service.AccountManagementService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class AdminUserPrivacyTest {

    @Autowired MockMvc mvc;
    @MockBean AccountManagementService accountManagementService;
    @MockBean ListingCleanupClient listingCleanupClient;

    private static RequestPostProcessor as(String role) {
        UserPrincipal p = UserPrincipal.builder().id(9L).email("x@stu.test")
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_" + role))).build();
        return authentication(new UsernamePasswordAuthenticationToken(p, null, p.getAuthorities()));
    }

    @BeforeEach
    void setUp() {
        // Mỗi lần gọi một danh sách mới: controller che dữ liệu trên chính các đối tượng này.
        when(accountManagementService.getAllUserAccounts()).thenAnswer(inv -> new ArrayList<>(List.of(UserProfileResponse.builder()
                .id(5L).fullName("Sinh Viên").citizenId("079201001234").birthDate(LocalDate.of(2003, 1, 2)).permanentAddress("Q8").build())));
        when(accountManagementService.getStaffAccounts()).thenAnswer(inv -> new ArrayList<>(List.of(UserProfileResponse.builder()
                .id(11L).fullName("Kiểm Duyệt").citizenId("079201009999").build())));
    }

    @Test
    void moderatorGetsNoCitizenIdBirthDateOrAddress() throws Exception {
        mvc.perform(get("/api/v1/users/admin/users").with(as("MODERATOR"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].fullName").value("Sinh Viên"))
                .andExpect(jsonPath("$.data[0].citizenId").doesNotExist())
                .andExpect(jsonPath("$.data[0].birthDate").doesNotExist())
                .andExpect(jsonPath("$.data[0].permanentAddress").doesNotExist());
        mvc.perform(get("/api/v1/users/admin/staff").with(as("MODERATOR"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].citizenId").doesNotExist());
    }

    @Test
    void adminStillSeesThem() throws Exception {
        mvc.perform(get("/api/v1/users/admin/users").with(as("ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].citizenId").value("079201001234"));
    }

    @Test
    void accountAuditLogsAreAdminOnly() throws Exception {
        mvc.perform(get("/api/v1/users/admin/audit-logs").with(as("MODERATOR"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/users/admin/audit-logs").with(as("ADMIN"))).andExpect(status().isOk());
    }
}
