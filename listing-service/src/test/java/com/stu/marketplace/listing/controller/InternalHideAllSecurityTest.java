package com.stu.marketplace.listing.controller;

import com.stu.marketplace.listing.security.JwtAuthenticationEntryPoint;
import com.stu.marketplace.listing.security.JwtTokenValidator;
import com.stu.marketplace.listing.security.SecurityConfig;
import com.stu.marketplace.listing.service.ListingCleanupService;
import com.stu.marketplace.listing.service.ListingService;
import com.stu.marketplace.listing.service.PriceCheckService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Endpoint nội bộ hide-all đi qua đúng chuỗi bảo mật thật: chỉ internal key mới gọi được. */
@WebMvcTest({ListingController.class, ListingCleanupController.class})
@Import({SecurityConfig.class, JwtAuthenticationEntryPoint.class, JwtTokenValidator.class})
class InternalHideAllSecurityTest {

    private static final String URL = "/api/v1/listings/internal/users/7/hide-all";

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ListingService listingService;

    @MockBean
    private ListingCleanupService cleanupService;

    @MockBean
    private PriceCheckService priceCheckService;

    @Test
    @DisplayName("Thiếu hoặc sai X-Internal-Service-Key → 401, không ẩn tin nào")
    void rejectsWithoutKey() throws Exception {
        mockMvc.perform(post(URL)).andExpect(status().isUnauthorized());
        mockMvc.perform(post(URL).header("X-Internal-Service-Key", "wrong")).andExpect(status().isUnauthorized());
        verifyNoInteractions(listingService);
    }

    @Test
    @DisplayName("Đúng internal key → 200 và ẩn tin của user")
    void hidesWithKey() throws Exception {
        when(listingService.hideAllBySeller(7L, "Chủ tài khoản đã ngừng hoạt động")).thenReturn(2);
        mockMvc.perform(post(URL).header("X-Internal-Service-Key", "test-internal-service-key"))
                .andExpect(status().isOk());
        verify(listingService).hideAllBySeller(7L, "Chủ tài khoản đã ngừng hoạt động");
    }

    @Test
    @DisplayName("Dọn dẹp: thiếu key hoặc chỉ là ADMIN đều không xoá được gì")
    void cleanupNeedsKey() throws Exception {
        var admin = org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user("a").roles("ADMIN");
        for (var request : java.util.List.of(get("/api/v1/listings/internal/cleanup?keepSellers="), post("/api/v1/listings/internal/cleanup?keepSellers=5,6"), delete("/api/v1/listings/internal/users/7/listings"))) {
            mockMvc.perform(request).andExpect(status().isUnauthorized());
            mockMvc.perform(request.with(admin)).andExpect(status().isForbidden());
        }
        verifyNoInteractions(cleanupService);
        mockMvc.perform(post("/api/v1/listings/internal/cleanup?keepSellers=5,6").header("X-Internal-Service-Key", "test-internal-service-key")).andExpect(status().isOk());
        verify(cleanupService).purgeHidden(java.util.Set.of(5L, 6L));
    }
}
