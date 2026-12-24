package com.stu.marketplace.identity.service;

import com.stu.marketplace.common.exception.AppException;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class GoogleTokenVerifierTest {

    private static final String CLIENT = "client-123.apps.googleusercontent.com";

    @Test
    void acceptsVerifiedSchoolAccountForThisClient() {
        assertEquals("dh52001234@student.stu.edu.vn", GoogleTokenVerifier.studentEmailFrom(
                Map.of("aud", CLIENT, "email_verified", "true", "email", "DH52001234@student.stu.edu.vn"), CLIENT));
    }

    @Test
    void rejectsOtherClientUnverifiedOrPersonalAccounts() {
        assertThrows(AppException.class, () -> GoogleTokenVerifier.studentEmailFrom(
                Map.of("aud", "someone-else", "email_verified", "true", "email", "dh52001234@student.stu.edu.vn"), CLIENT));
        assertThrows(AppException.class, () -> GoogleTokenVerifier.studentEmailFrom(
                Map.of("aud", CLIENT, "email_verified", "false", "email", "dh52001234@student.stu.edu.vn"), CLIENT));
        assertThrows(AppException.class, () -> GoogleTokenVerifier.studentEmailFrom(
                Map.of("aud", CLIENT, "email_verified", "true", "email", "an.tran@gmail.com"), CLIENT));
        assertThrows(AppException.class, () -> GoogleTokenVerifier.studentEmailFrom(
                Map.of("aud", CLIENT, "email_verified", "true", "email", "an.tran@student.stu.edu.vn"), CLIENT));
        assertThrows(AppException.class, () -> GoogleTokenVerifier.studentEmailFrom(
                Map.of("aud", CLIENT, "email_verified", "true", "email", "dh52001234@stu.edu.vn"), CLIENT));
        assertThrows(AppException.class, () -> GoogleTokenVerifier.studentEmailFrom(null, CLIENT));
    }
}
