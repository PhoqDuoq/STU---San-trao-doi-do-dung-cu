package com.stu.marketplace.billing.controller;

import com.stu.marketplace.common.dto.ApiResponse;
import com.stu.marketplace.billing.dto.PaymentCallbackRequest;
import com.stu.marketplace.billing.dto.PaymentTransactionResponse;
import com.stu.marketplace.billing.dto.ProcessPaymentRequest;
import com.stu.marketplace.billing.security.UserPrincipal;
import com.stu.marketplace.billing.service.PaymentService;
import com.stu.marketplace.billing.service.VnPayService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;
    private final VnPayService vnPayService;

    @PostMapping("/api/v1/billing/vnpay/create")
    public ResponseEntity<ApiResponse<Map<String, Object>>> createVnPayPayment(
            @RequestBody Map<String, Object> body,
            HttpServletRequest request,
            @AuthenticationPrincipal UserPrincipal user
    ) {
        Long listingId = Long.valueOf(String.valueOf(body.get("listingId")));
        Long amount = body.get("amount") != null ? Long.valueOf(String.valueOf(body.get("amount"))) : 10000L;
        String returnUrl = body.get("returnUrl") != null ? String.valueOf(body.get("returnUrl")) : null;
        String clientIp = request.getHeader("X-Forwarded-For");
        if (clientIp == null || clientIp.isBlank()) {
            clientIp = request.getRemoteAddr();
        }
        Map<String, Object> result = vnPayService.createPaymentUrl(listingId, amount, returnUrl, clientIp, user);
        return ResponseEntity.ok(ApiResponse.success("VNPay payment URL created", result));
    }

    @GetMapping("/api/v1/billing/vnpay/return")
    public ResponseEntity<ApiResponse<Map<String, Object>>> handleVnPayReturn(
            @RequestParam Map<String, String> params
    ) {
        Map<String, Object> result = vnPayService.verifyReturn(params);
        return ResponseEntity.ok(ApiResponse.success("VNPay return verified", result));
    }

    @PostMapping({"/api/v1/billing/invoices/{id}/pay", "/api/v1/invoices/{id}/pay"})
    public ResponseEntity<ApiResponse<PaymentTransactionResponse>> payInvoice(
            @PathVariable Long id,
            @Valid @RequestBody ProcessPaymentRequest req,
            @AuthenticationPrincipal UserPrincipal user
    ) {
        PaymentTransactionResponse response = paymentService.processSandboxPayment(id, req, user);
        return ResponseEntity.ok(ApiResponse.success("Platform listing fee payment completed successfully", response));
    }

    @PostMapping("/api/v1/billing/payments/callback")
    public ResponseEntity<ApiResponse<PaymentTransactionResponse>> handleCallback(
            @Valid @RequestBody PaymentCallbackRequest req
    ) {
        PaymentTransactionResponse response = paymentService.handleGatewayCallback(req);
        return ResponseEntity.ok(ApiResponse.success("Gateway callback processed", response));
    }

    @GetMapping({"/api/v1/billing/invoices/{id}/transactions", "/api/v1/invoices/{id}/transactions"})
    public ResponseEntity<ApiResponse<List<PaymentTransactionResponse>>> getInvoiceTransactions(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal user
    ) {
        List<PaymentTransactionResponse> response = paymentService.getTransactionsForInvoice(id, user);
        return ResponseEntity.ok(ApiResponse.success("Payment transactions retrieved", response));
    }

    /**
     * Strict R3 Invariant Guard: Prohibits student-to-student payments, escrow, and digital wallets.
     */
    @PostMapping({"/api/v1/billing/payments/transfers", "/api/v1/billing/transfers", "/api/v1/billing/escrow"})
    public ResponseEntity<ApiResponse<Void>> rejectPeerToPeerPayment() {
        paymentService.rejectStudentToStudentPayment();
        return ResponseEntity.badRequest().build();
    }
}
