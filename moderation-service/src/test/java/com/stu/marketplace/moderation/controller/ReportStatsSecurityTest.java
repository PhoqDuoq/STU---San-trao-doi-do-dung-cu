package com.stu.marketplace.moderation.controller;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.moderation.security.JwtAuthFilter;
import com.stu.marketplace.moderation.security.JwtAuthenticationEntryPoint;
import com.stu.marketplace.moderation.security.JwtTokenValidator;
import com.stu.marketplace.moderation.security.SecurityConfig;
import com.stu.marketplace.moderation.service.ReportService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ReportController.class)
@Import({SecurityConfig.class, JwtAuthFilter.class, JwtAuthenticationEntryPoint.class, JwtTokenValidator.class})
class ReportStatsSecurityTest {

    @Autowired MockMvc mockMvc;
    @MockBean ReportService reportService;

    @Test
    void onlyStaffSeesStatsAndBadDaysIs400() throws Exception {
        String url = "/api/v1/moderation/reports/stats?days=14";
        mockMvc.perform(get(url)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(url).with(user("s").roles("STUDENT"))).andExpect(status().isForbidden());
        mockMvc.perform(get(url).with(user("a").roles("ADMIN"))).andExpect(status().isOk());
        mockMvc.perform(get(url).with(user("m").roles("MODERATOR"))).andExpect(status().isOk());
        when(reportService.stats(9)).thenThrow(new AppException(ErrorCode.BAD_REQUEST, "Chỉ xem được 7, 14 hoặc 30 ngày."));
        mockMvc.perform(get("/api/v1/moderation/reports/stats?days=9").with(user("a").roles("ADMIN"))).andExpect(status().isBadRequest());
    }
}
