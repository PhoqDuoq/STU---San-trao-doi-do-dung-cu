package com.stu.marketplace.identity.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.stu.marketplace.identity.dto.request.SignupCompleteRequest;
import com.stu.marketplace.identity.dto.request.SignupStartRequest;
import com.stu.marketplace.identity.service.AuthService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private AuthService authService;

    @Test
    @DisplayName("POST /api/v1/auth/signup/start with a non-school email should return 400 Bad Request")
    void testSignupStart_NonSchoolEmail_Returns400() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup/start")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SignupStartRequest("an@gmail.com"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.code").value(400))
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.data.email").exists());
    }

    @Test
    @DisplayName("Codes that are not exactly 6 digits return 400 Bad Request")
    void testBadCode_Returns400() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup/verify").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"dh52001234@student.stu.edu.vn\",\"code\":\"12345\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"dh52001234@student.stu.edu.vn\",\"newPassword\":\"secret-123\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("POST /api/v1/auth/signup/complete with blank password and bad phone should return 400 Bad Request")
    void testSignupComplete_Invalid_Returns400() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup/complete")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SignupCompleteRequest("token", "123", "", java.time.LocalDate.now().plusDays(1), "123", " ", null))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.password").exists())
                .andExpect(jsonPath("$.data.phone").exists())
                .andExpect(jsonPath("$.data.birthDate").exists())
                .andExpect(jsonPath("$.data.citizenId").exists())
                .andExpect(jsonPath("$.data.permanentAddress").exists());

        mockMvc.perform(post("/api/v1/auth/signup/complete").contentType(MediaType.APPLICATION_JSON).content("{\"birthDate\":\"abc\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("PUT /api/v1/auth/password with a new password lacking an upper-case letter should return 400 on newPassword")
    void testChangePassword_WeakPassword_Returns400() throws Exception {
        mockMvc.perform(put("/api/v1/auth/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"oldPassword\":\"Old12345\",\"newPassword\":\"abcdef12\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.data.newPassword").exists());
    }
}
