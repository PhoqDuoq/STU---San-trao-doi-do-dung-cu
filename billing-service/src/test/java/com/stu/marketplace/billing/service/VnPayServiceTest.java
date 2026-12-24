package com.stu.marketplace.billing.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.stu.marketplace.billing.entity.FeePackage;
import com.stu.marketplace.billing.entity.Invoice;
import com.stu.marketplace.billing.repository.FeePackageRepository;
import com.stu.marketplace.billing.repository.InvoiceRepository;
import com.stu.marketplace.billing.repository.PaymentTransactionRepository;
import com.stu.marketplace.billing.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class VnPayServiceTest {

    @Test
    void feeIsAlwaysSetByTheServer() {
        InvoiceRepository invoices = mock(InvoiceRepository.class);
        FeePackageRepository packages = mock(FeePackageRepository.class);
        when(packages.findAll()).thenReturn(List.of(new FeePackage()));
        when(invoices.save(any(Invoice.class))).thenAnswer(i -> i.getArgument(0));
        VnPayService service = new VnPayService(invoices, mock(PaymentTransactionRepository.class), packages, new ObjectMapper());
        ReflectionTestUtils.setField(service, "tmnCode", "TEST");
        ReflectionTestUtils.setField(service, "hashSecret", "secret");
        ReflectionTestUtils.setField(service, "vnpUrl", "https://pay.test");
        ReflectionTestUtils.setField(service, "defaultReturnUrl", "http://return.test");

        Map<String, Object> result = service.createPaymentUrl(5L, null, "127.0.0.1", UserPrincipal.builder().id(1L).build());

        assertEquals(10000L, result.get("amount"));
        assertTrue(String.valueOf(result.get("paymentUrl")).contains("vnp_Amount=1000000&"));
        verify(invoices).save(argThat(i -> i.getAmount().compareTo(BigDecimal.valueOf(10000)) == 0));
    }
}
