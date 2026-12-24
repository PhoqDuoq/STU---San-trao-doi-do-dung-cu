package com.stu.marketplace.transaction.controller;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.transaction.dto.TransactionResponse;
import com.stu.marketplace.transaction.exception.GlobalExceptionHandler;
import com.stu.marketplace.transaction.security.*;
import com.stu.marketplace.transaction.service.TransactionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TransactionController.class)
@Import({SecurityConfig.class, JwtAuthFilter.class, JwtTokenValidator.class, JwtAuthenticationEntryPoint.class, GlobalExceptionHandler.class})
class SettleDisputeSecurityTest {

    @Autowired MockMvc mvc;
    @MockBean TransactionService transactionService;

    private static RequestPostProcessor as(String role) {
        UserPrincipal p = UserPrincipal.builder().id(7L).email("x@stu.edu.vn").accountStatus("ACTIVE")
                .authorities(List.of(new SimpleGrantedAuthority("ROLE_" + role))).build();
        return authentication(new UsernamePasswordAuthenticationToken(p, null, p.getAuthorities()));
    }

    private static final String BODY = "{\"reason\":\"Hai bên đã gặp lại và thống nhất\"}";

    @Test
    void studentCannotSettle() throws Exception {
        mvc.perform(patch("/api/v1/transactions/5/settle").with(as("STUDENT")).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isForbidden());
        verifyNoInteractions(transactionService);
    }

    @Test
    void moderatorSettlesWithReason() throws Exception {
        when(transactionService.settleDispute(eq(7L), eq(5L), any())).thenReturn(TransactionResponse.builder().id(5L).build());
        mvc.perform(patch("/api/v1/transactions/5/settle").with(as("MODERATOR")).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isOk());
    }

    @Test
    void missingReasonIs400() throws Exception {
        mvc.perform(patch("/api/v1/transactions/5/settle").with(as("ADMIN")).contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"  \"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(transactionService);
    }

    @Test
    void wrongStatusIsRejected() throws Exception {
        when(transactionService.settleDispute(anyLong(), anyLong(), any()))
                .thenThrow(new AppException(ErrorCode.INVALID_TRANSACTION_STATUS, "not disputed"));
        mvc.perform(patch("/api/v1/transactions/5/settle").with(as("MODERATOR")).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isBadRequest());
    }

    @Test
    void resolvedDisputesForStaffOnly() throws Exception {
        mvc.perform(get("/api/v1/transactions/disputes").param("resolved", "true").with(as("STUDENT"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/transactions/disputes").param("resolved", "true").with(as("MODERATOR"))).andExpect(status().isOk());
        verify(transactionService).getDisputedTransactions(0, 50, true);
    }
}
