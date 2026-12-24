package com.stu.marketplace.identity.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.net.ssl.SSLSocketFactory;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

/** Soạn và gửi email (xác minh, đăng ký, đặt lại mật khẩu) qua SMTP. */
@Slf4j
@Service
public class EmailService {
    public record EmailDispatchResult(boolean sent, String message) {}

    @Value("${app.frontend-url:http://127.0.0.1:5176}")
    private String frontendUrl;
    @Value("${spring.mail.username:}")
    private String mailUsername;
    @Value("${spring.mail.password:}")
    private String mailPassword;
    @Value("${spring.mail.host:smtp.gmail.com}")
    private String mailHost;
    @Value("${spring.mail.port:587}")
    private int mailPort;

    public EmailDispatchResult sendVerificationEmail(String toEmail, String fullName, String token, String requestOrigin) {
        String actionUrl = resolveBaseUrl(requestOrigin) + "/verify-email?token=" + token;
        String html = buildEmailTemplate(
                "Xác minh email", fullName,
                "Vui lòng nhấn nút bên dưới để xác minh email tài khoản STU.",
                "Xác minh email", actionUrl, "Liên kết xác minh có hiệu lực trong 24 giờ.");
        return dispatchEmail(toEmail, "[STU Marketplace] Xác minh email", html);
    }

    public EmailDispatchResult sendSignupEmail(String toEmail, String token, String requestOrigin) {
        String actionUrl = resolveBaseUrl(requestOrigin) + "/register/complete?token=" + token;
        String html = buildEmailTemplate(
                "Xác nhận đăng ký", toEmail,
                "Nhấn nút bên dưới để xác nhận email sinh viên và hoàn tất tài khoản STU Marketplace.",
                "Xác nhận và hoàn tất đăng ký", actionUrl, "Liên kết có hiệu lực trong 15 phút.");
        EmailDispatchResult result = dispatchEmail(toEmail, "[STU Marketplace] Xác nhận đăng ký", html);
        if (!result.sent() && (mailUsername == null || mailUsername.isBlank())) {
            // Máy dev chưa cấu hình SMTP: in liên kết ra log để vẫn thử được đăng ký. Có SMTP thì không bao giờ log token.
            log.warn("SMTP chưa cấu hình - liên kết đăng ký cho {}: {}", toEmail, actionUrl);
        }
        return result;
    }

    public EmailDispatchResult sendPasswordResetEmail(String toEmail, String fullName, String token, String requestOrigin) {
        String actionUrl = resolveBaseUrl(requestOrigin) + "/reset-password?token=" + token;
        String html = buildEmailTemplate(
                "Đặt lại mật khẩu", fullName,
                "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản STU Marketplace của bạn.",
                "Đặt lại mật khẩu", actionUrl, "Liên kết đặt lại mật khẩu có hiệu lực trong 1 giờ.");
        return dispatchEmail(toEmail, "[STU Marketplace] Đặt lại mật khẩu", html);
    }

    private EmailDispatchResult dispatchEmail(String toEmail, String subject, String htmlBody) {
        if (mailUsername == null || mailUsername.isBlank() || mailPassword == null || mailPassword.isBlank()) {
            log.warn("SMTP credentials are not configured; email was not sent to {}", toEmail);
            return new EmailDispatchResult(false, "SMTP chưa được cấu hình.");
        }
        try {
            sendHtmlEmailViaSmtp(toEmail, subject, htmlBody);
            log.info("Email sent successfully via SMTP to {}", toEmail);
            return new EmailDispatchResult(true, "Email đã được gửi.");
        } catch (Exception e) {
            log.warn("Could not send email via SMTP to {} ({})", toEmail, e.getMessage());
            return new EmailDispatchResult(false, "Không thể gửi email lúc này.");
        }
    }

    private String resolveBaseUrl(String requestOrigin) {
        if (requestOrigin != null && !requestOrigin.isBlank()) {
            try {
                URI uri = URI.create(requestOrigin.trim());
                String scheme = uri.getScheme();
                String host = uri.getHost();
                if (("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) && host != null && !host.isBlank()) {
                    return scheme.toLowerCase() + "://" + host + (uri.getPort() > 0 ? ":" + uri.getPort() : "");
                }
            } catch (Exception ignored) {
                // Use configured frontend URL when the request origin is invalid.
            }
        }
        return frontendUrl != null && frontendUrl.endsWith("/")
                ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }

    private String buildEmailTemplate(String title, String fullName, String intro, String buttonText,
                                      String actionUrl, String expiryNote) {
        String safeUrl = escapeHtml(actionUrl);
        return "<!DOCTYPE html><html><head><meta charset=\"UTF-8\"></head>" +
                "<body style=\"font-family:Arial,sans-serif;background:#f8fafc;padding:24px;color:#1e293b\">" +
                "<div style=\"max-width:580px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;border:1px solid #e2e8f0\">" +
                "<h1 style=\"color:#e65100;font-size:24px\">STU Marketplace</h1>" +
                "<h2 style=\"font-size:20px;color:#0f172a\">Chào " + escapeHtml(fullName) + "</h2>" +
                "<h3>" + escapeHtml(title) + "</h3>" +
                "<p style=\"font-size:15px;line-height:1.6;color:#334155\">" + intro + "</p>" +
                "<div style=\"text-align:center;margin:32px 0\"><a href=\"" + safeUrl +
                "\" style=\"display:inline-block;background:#e65100;color:#fff;text-decoration:none;font-weight:bold;padding:14px 32px;border-radius:8px\">" +
                escapeHtml(buttonText) + "</a></div>" +
                "<p style=\"font-size:13px;color:#64748b;line-height:1.5\">" + escapeHtml(expiryNote) +
                " Nếu nút không hoạt động, sao chép liên kết này vào trình duyệt:<br/><a href=\"" + safeUrl +
                "\" style=\"word-break:break-all\">" + safeUrl + "</a></p>" +
                "<hr style=\"border:0;border-top:1px solid #f1f5f9;margin:24px 0\"/>" +
                "<p style=\"font-size:12px;color:#94a3b8;text-align:center\">STU Marketplace · Trường Đại học Công nghệ Sài Gòn</p>" +
                "</div></body></html>";
    }

    private void sendHtmlEmailViaSmtp(String toEmail, String subject, String htmlBody) throws Exception {
        Socket socket;
        BufferedReader reader;
        BufferedWriter writer;
        if (mailPort == 465) {
            socket = SSLSocketFactory.getDefault().createSocket();
            socket.connect(new InetSocketAddress(mailHost, mailPort), 5000);
            socket.setSoTimeout(10000);
            reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));
            expectSmtpCode(readSmtpResponse(reader), '2');
            sendSmtpCommand(writer, "EHLO localhost");
            expectSmtpCode(readSmtpResponse(reader), '2');
        } else {
            Socket plain = new Socket();
            plain.connect(new InetSocketAddress(mailHost, mailPort), 5000);
            plain.setSoTimeout(10000);
            BufferedReader plainReader = new BufferedReader(new InputStreamReader(plain.getInputStream(), StandardCharsets.UTF_8));
            BufferedWriter plainWriter = new BufferedWriter(new OutputStreamWriter(plain.getOutputStream(), StandardCharsets.UTF_8));
            expectSmtpCode(readSmtpResponse(plainReader), '2');
            sendSmtpCommand(plainWriter, "EHLO localhost");
            expectSmtpCode(readSmtpResponse(plainReader), '2');
            sendSmtpCommand(plainWriter, "STARTTLS");
            expectSmtpCode(readSmtpResponse(plainReader), '2');
            socket = ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(plain, mailHost, mailPort, true);
            socket.setSoTimeout(10000);
            reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));
            sendSmtpCommand(writer, "EHLO localhost");
            expectSmtpCode(readSmtpResponse(reader), '2');
        }

        try (Socket s = socket; BufferedReader r = reader; BufferedWriter w = writer) {
            sendSmtpCommand(w, "AUTH LOGIN");
            expectSmtpCode(readSmtpResponse(r), '3');
            sendSmtpCommand(w, Base64.getEncoder().encodeToString(mailUsername.getBytes(StandardCharsets.UTF_8)));
            expectSmtpCode(readSmtpResponse(r), '3');
            sendSmtpCommand(w, Base64.getEncoder().encodeToString(mailPassword.replace(" ", "").getBytes(StandardCharsets.UTF_8)));
            expectSmtpCode(readSmtpResponse(r), '2');
            sendSmtpCommand(w, "MAIL FROM:<" + mailUsername + ">");
            expectSmtpCode(readSmtpResponse(r), '2');
            sendSmtpCommand(w, "RCPT TO:<" + toEmail + ">");
            expectSmtpCode(readSmtpResponse(r), '2');
            sendSmtpCommand(w, "DATA");
            expectSmtpCode(readSmtpResponse(r), '3');
            w.write("From: STU Marketplace <" + mailUsername + ">\r\n");
            w.write("To: <" + toEmail + ">\r\n");
            w.write("Subject: =?UTF-8?B?" + Base64.getEncoder().encodeToString(subject.getBytes(StandardCharsets.UTF_8)) + "?=\r\n");
            w.write("MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n");
            w.write(htmlBody + "\r\n.\r\n");
            w.flush();
            expectSmtpCode(readSmtpResponse(r), '2');
            sendSmtpCommand(w, "QUIT");
            readSmtpResponse(r);
        }
    }

    private void expectSmtpCode(String response, char expectedPrefix) throws IOException {
        if (response == null || response.isBlank() || response.charAt(0) != expectedPrefix) {
            throw new IOException("SMTP rejected the request: " + (response == null ? "empty response" : response.trim()));
        }
    }

    private void sendSmtpCommand(BufferedWriter writer, String command) throws IOException {
        writer.write(command + "\r\n");
        writer.flush();
    }

    private String readSmtpResponse(BufferedReader reader) throws IOException {
        String line;
        StringBuilder response = new StringBuilder();
        while ((line = reader.readLine()) != null) {
            response.append(line).append('\n');
            if (line.length() >= 4 && line.charAt(3) == ' ') break;
        }
        return response.toString();
    }

    private String escapeHtml(String text) {
        if (text == null) return "";
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;");
    }
}
