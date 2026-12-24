package com.stu.marketplace.billing.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.stu.marketplace.billing.entity.*;
import com.stu.marketplace.billing.repository.FeePackageRepository;
import com.stu.marketplace.billing.repository.InvoiceRepository;
import com.stu.marketplace.billing.repository.PaymentTransactionRepository;
import com.stu.marketplace.billing.security.UserPrincipal;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/** Thanh toán phí đăng tin qua VNPAY: tạo URL có chữ ký HMAC-SHA512 và kiểm tra chữ ký khi VNPAY trả về. */
@Slf4j
@Service
@RequiredArgsConstructor
public class VnPayService {

    private static final long LISTING_FEE_VND = 10000L;
    private static final String TXN_REF_PREFIX = "VNP";

    private final InvoiceRepository invoiceRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final FeePackageRepository feePackageRepository;
    private final ObjectMapper objectMapper;

    @Value("${vnpay.tmn-code:E4QMBHZV}")
    private String tmnCode;

    @Value("${vnpay.hash-secret:GHGOHKZVSPSUZTGWUQAZSLVNMHPONLZI}")
    private String hashSecret;

    @Value("${vnpay.url:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}")
    private String vnpUrl;

    @Value("${vnpay.return-url:http://127.0.0.1:5176/payment/vnpay-return}")
    private String defaultReturnUrl;

    @Transactional
    public Map<String, Object> createPaymentUrl(
            Long listingId,
            String customReturnUrl,
            String clientIp,
            UserPrincipal user
    ) {
        String invoiceCode = "INV-" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd")) + "-" +
                UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();

        FeePackage feePackage = feePackageRepository.findAll().stream().findFirst()
                .orElseGet(() -> feePackageRepository.save(FeePackage.builder()
                        .name("Phí đăng tin cơ bản")
                        .price(BigDecimal.valueOf(LISTING_FEE_VND))
                        .durationDays(30)
                        .isActive(true)
                        .build()));

        Invoice invoice = Invoice.builder()
                .invoiceCode(invoiceCode)
                .userId(user.getId())
                .listingId(listingId)
                .feePackage(feePackage)
                .amount(BigDecimal.valueOf(LISTING_FEE_VND))
                .status(InvoiceStatus.PENDING)
                .build();
        Invoice savedInvoice = invoiceRepository.save(invoice);

        String txnRef = TXN_REF_PREFIX + listingId + "T" + System.currentTimeMillis();
        PaymentTransaction txn = PaymentTransaction.builder()
                .invoice(savedInvoice)
                .gatewayProvider(PaymentGatewayProvider.VNPAY)
                .gatewayTxnRef(txnRef)
                .amount(savedInvoice.getAmount())
                .status(PaymentStatus.PENDING)
                .build();
        paymentTransactionRepository.save(txn);

        ZonedDateTime now = ZonedDateTime.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

        Map<String, String> vnpParams = new TreeMap<>();
        vnpParams.put("vnp_Version", "2.1.0");
        vnpParams.put("vnp_Command", "pay");
        vnpParams.put("vnp_TmnCode", tmnCode);
        vnpParams.put("vnp_Amount", String.valueOf(LISTING_FEE_VND * 100));
        vnpParams.put("vnp_CurrCode", "VND");
        vnpParams.put("vnp_TxnRef", txnRef);
        vnpParams.put("vnp_OrderInfo", "Thanh toan phi dang tin #" + listingId);
        vnpParams.put("vnp_OrderType", "other");
        vnpParams.put("vnp_Locale", "vn");
        vnpParams.put("vnp_ReturnUrl", (customReturnUrl != null && !customReturnUrl.isBlank()) ? customReturnUrl : defaultReturnUrl);
        vnpParams.put("vnp_IpAddr", (clientIp != null && !clientIp.isBlank()) ? clientIp : "127.0.0.1");
        vnpParams.put("vnp_CreateDate", now.format(fmt));
        vnpParams.put("vnp_ExpireDate", now.plusMinutes(15).format(fmt));

        StringBuilder hashData = new StringBuilder();
        StringBuilder query = new StringBuilder();
        Iterator<Map.Entry<String, String>> itr = vnpParams.entrySet().iterator();
        while (itr.hasNext()) {
            Map.Entry<String, String> entry = itr.next();
            String fieldName = entry.getKey();
            String fieldValue = entry.getValue();
            if (fieldValue != null && !fieldValue.isEmpty()) {
                hashData.append(fieldName).append('=').append(URLEncoder.encode(fieldValue, StandardCharsets.US_ASCII));
                query.append(URLEncoder.encode(fieldName, StandardCharsets.US_ASCII))
                     .append('=')
                     .append(URLEncoder.encode(fieldValue, StandardCharsets.US_ASCII));
                if (itr.hasNext()) {
                    hashData.append('&');
                    query.append('&');
                }
            }
        }

        String secureHash = hmacSHA512(hashSecret, hashData.toString());
        String paymentUrl = vnpUrl + "?" + query + "&vnp_SecureHash=" + secureHash;

        log.info("Created VNPay payment URL for listing #{} (invoice: {}, txnRef: {})", listingId, invoiceCode, txnRef);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("paymentUrl", paymentUrl);
        result.put("txnRef", txnRef);
        result.put("invoiceId", savedInvoice.getId());
        result.put("invoiceCode", invoiceCode);
        result.put("amount", LISTING_FEE_VND);
        return result;
    }

    @Transactional
    public Map<String, Object> verifyReturn(Map<String, String> params) {
        String receivedHash = params.get("vnp_SecureHash");
        Map<String, String> sorted = new TreeMap<>();
        for (Map.Entry<String, String> entry : params.entrySet()) {
            String key = entry.getKey();
            if (key.startsWith("vnp_") && !"vnp_SecureHash".equals(key) && !"vnp_SecureHashType".equals(key)) {
                if (entry.getValue() != null && !entry.getValue().isEmpty()) {
                    sorted.put(key, entry.getValue());
                }
            }
        }

        StringBuilder hashData = new StringBuilder();
        Iterator<Map.Entry<String, String>> itr = sorted.entrySet().iterator();
        while (itr.hasNext()) {
            Map.Entry<String, String> entry = itr.next();
            hashData.append(entry.getKey()).append('=').append(URLEncoder.encode(entry.getValue(), StandardCharsets.US_ASCII));
            if (itr.hasNext()) {
                hashData.append('&');
            }
        }

        String computedHash = hmacSHA512(hashSecret, hashData.toString());
        if (receivedHash == null || !computedHash.equalsIgnoreCase(receivedHash)) {
            throw new AppException(ErrorCode.PAYMENT_FAILED, "Chữ ký VNPay không hợp lệ (Invalid SecureHash)");
        }

        String txnRef = params.get("vnp_TxnRef");
        String responseCode = params.get("vnp_ResponseCode");
        String txnStatus = params.get("vnp_TransactionStatus");
        boolean isSuccess = "00".equals(responseCode) && ("00".equals(txnStatus) || txnStatus == null);

        PaymentTransaction txn = paymentTransactionRepository.findByGatewayTxnRef(txnRef)
                .orElseThrow(() -> new AppException(ErrorCode.PAYMENT_FAILED, "Không tìm thấy giao dịch: " + txnRef));

        Invoice invoice = txn.getInvoice();
        if (txn.getStatus() == PaymentStatus.PENDING) {
            txn.setGatewayResponseCode(responseCode);
            txn.setStatus(isSuccess ? PaymentStatus.SUCCESS : PaymentStatus.FAILED);
            try {
                txn.setCallbackPayload(objectMapper.writeValueAsString(params));
            } catch (Exception e) {
                txn.setCallbackPayload("{}");
            }
            paymentTransactionRepository.save(txn);

            if (isSuccess) {
                invoice.setStatus(InvoiceStatus.PAID);
                invoice.setPaidAt(LocalDateTime.now());
                invoiceRepository.save(invoice);
                log.info("VNPay payment SUCCESS for listing #{} (txnRef: {})", invoice.getListingId(), txnRef);
            } else {
                invoice.setStatus(InvoiceStatus.FAILED);
                invoiceRepository.save(invoice);
                log.warn("VNPay payment FAILED for listing #{} (txnRef: {}, code: {})", invoice.getListingId(), txnRef, responseCode);
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", isSuccess);
        result.put("responseCode", responseCode);
        result.put("txnRef", txnRef);
        result.put("listingId", invoice.getListingId());
        result.put("invoiceId", invoice.getId());
        result.put("amount", invoice.getAmount());
        result.put("message", isSuccess
                ? "Thanh toán phí đăng tin qua VNPay thành công."
                : "Thanh toán VNPay chưa thành công (mã: " + responseCode + ").");
        return result;
    }

    /** Chỉ tính giao dịch do cổng VNPAY xác nhận; trả thử qua /invoices/{id}/pay (mã TXN-...) không được tính. */
    @Transactional(readOnly = true)
    public boolean isListingFeePaid(Long listingId) {
        return paymentTransactionRepository.existsByInvoice_ListingIdAndStatusAndGatewayTxnRefStartingWithAndAmountGreaterThanEqual(
                listingId, PaymentStatus.SUCCESS, TXN_REF_PREFIX, BigDecimal.valueOf(LISTING_FEE_VND));
    }

    private String hmacSHA512(String key, String data) {
        try {
            Mac hmac512 = Mac.getInstance("HmacSHA512");
            SecretKeySpec secretKey = new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA512");
            hmac512.init(secretKey);
            byte[] result = hmac512.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(2 * result.length);
            for (byte b : result) {
                sb.append(String.format("%02x", b & 0xff));
            }
            return sb.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to compute HMAC-SHA512 for VNPay", ex);
        }
    }
}
