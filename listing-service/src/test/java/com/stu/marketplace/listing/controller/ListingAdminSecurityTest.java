package com.stu.marketplace.listing.controller;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.listing.dto.ListingFilterRequest;
import com.stu.marketplace.listing.dto.PagedResponse;
import com.stu.marketplace.listing.security.JwtAuthenticationEntryPoint;
import com.stu.marketplace.listing.security.JwtTokenValidator;
import com.stu.marketplace.listing.security.SecurityConfig;
import com.stu.marketplace.listing.security.UserPrincipal;
import com.stu.marketplace.listing.service.ListingService;
import com.stu.marketplace.listing.service.ListingStatsService;
import com.stu.marketplace.listing.service.PriceCheckService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({ListingAdminController.class, ListingController.class})
@Import({SecurityConfig.class, JwtAuthenticationEntryPoint.class, JwtTokenValidator.class})
class ListingAdminSecurityTest {

    @Autowired MockMvc mockMvc;
    @MockBean ListingStatsService statsService;
    @MockBean ListingService listingService;
    @MockBean PriceCheckService priceCheckService;

    @Test
    void statsAndLogsOnlyForStaff() throws Exception {
        for (String url : List.of("/api/v1/listings/admin/stats?days=14", "/api/v1/listings/admin/moderation-logs")) {
            mockMvc.perform(get(url)).andExpect(status().isUnauthorized());
            mockMvc.perform(get(url).with(user("s").roles("STUDENT"))).andExpect(status().isForbidden());
            mockMvc.perform(get(url).with(user("a").roles("ADMIN"))).andExpect(status().isOk());
            mockMvc.perform(get(url).with(user("m").roles("MODERATOR"))).andExpect(status().isOk());
        }
    }

    @Test
    void badDaysIs400() throws Exception {
        when(statsService.stats(5)).thenThrow(new AppException(ErrorCode.BAD_REQUEST, "Chỉ xem được 7, 14 hoặc 30 ngày."));
        mockMvc.perform(get("/api/v1/listings/admin/stats?days=5").with(user("a").roles("ADMIN"))).andExpect(status().isBadRequest());
    }

    @Test
    void allStatusesOnlyCountsForStaff() throws Exception {
        when(listingService.searchListings(any(ListingFilterRequest.class), anyBoolean())).thenReturn(PagedResponse.<com.stu.marketplace.listing.dto.ListingResponse>builder().content(List.of()).build());
        mockMvc.perform(get("/api/v1/listings?allStatuses=true")).andExpect(status().isOk());
        verify(listingService).searchListings(argThat(f -> Boolean.TRUE.equals(f.getAllStatuses())), eq(false));
        UserPrincipal admin = new UserPrincipal(1L, "a@stu.edu.vn", null, "ACTIVE", List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
        mockMvc.perform(get("/api/v1/listings?allStatuses=true").with(authentication(new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(admin, null, admin.getAuthorities()))))
                .andExpect(status().isOk());
        verify(listingService).searchListings(any(ListingFilterRequest.class), eq(true));
    }
}
