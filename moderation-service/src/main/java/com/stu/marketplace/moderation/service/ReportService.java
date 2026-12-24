package com.stu.marketplace.moderation.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.moderation.dto.*;
import com.stu.marketplace.moderation.entity.*;
import com.stu.marketplace.moderation.repository.ReportRepository;
import com.stu.marketplace.moderation.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Báo cáo vi phạm: người dùng gửi → kiểm duyệt viên nhận xử lý → giải quyết hoặc bác bỏ.
 * Khi giải quyết có thể gọi identity-service để khoá tài khoản, listing-service để gỡ tin.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReportService {

    private static final ObjectMapper JSON = new ObjectMapper();

    private final ReportRepository reportRepository;
    private final ModerationAuditLogService auditLogService;
    private final PenaltyService penaltyService;

    @Transactional
    public ReportResponse createReport(CreateReportRequest req, UserPrincipal reporter) {
        // Anti-self report invariant
        if (req.getTargetType() == ReportTargetType.USER && req.getTargetId().equals(reporter.getId())) {
            throw new AppException(ErrorCode.CANNOT_REPORT_SELF, "User cannot report themselves");
        }

        // Anti-duplicate pending report invariant
        boolean existsPending = reportRepository.existsByReporterIdAndTargetTypeAndTargetIdAndStatusIn(
                reporter.getId(),
                req.getTargetType(),
                req.getTargetId(),
                List.of(ReportStatus.PENDING, ReportStatus.INVESTIGATING)
        );
        if (existsPending) {
            throw new AppException(ErrorCode.REPORT_ALREADY_EXISTS,
                    "A pending or investigating report already exists for this target by you");
        }

        Report report = Report.builder()
                .reporterId(reporter.getId())
                .targetType(req.getTargetType())
                .targetId(req.getTargetId())
                .reason(req.getReason())
                .details(req.getDetails())
                .evidenceImageUrl(req.getEvidenceImageUrl())
                .status(ReportStatus.PENDING)
                .build();

        Report saved = reportRepository.save(report);
        log.info("Report {} submitted by user {} against {} id: {}",
                saved.getId(), reporter.getId(), req.getTargetType(), req.getTargetId());
        return ReportResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public PagedResponse<ReportResponse> getMyReports(UserPrincipal reporter, Pageable pageable) {
        Page<Report> page = reportRepository.findByReporterId(reporter.getId(), pageable);
        return PagedResponse.from(page.map(ReportResponse::fromEntity));
    }

    @Transactional(readOnly = true)
    public PagedResponse<ReportResponse> getReportQueue(ReportStatus status, ReportTargetType targetType, Pageable pageable) {
        Page<Report> page;
        if (status != null && targetType != null) {
            page = reportRepository.findByStatusAndTargetType(status, targetType, pageable);
        } else if (status != null) {
            page = reportRepository.findByStatus(status, pageable);
        } else if (targetType != null) {
            page = reportRepository.findByTargetType(targetType, pageable);
        } else {
            page = reportRepository.findAll(pageable);
        }
        return PagedResponse.from(page.map(ReportResponse::fromEntity));
    }

    @Transactional(readOnly = true)
    public ReportResponse getReportById(Long id) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.REPORT_NOT_FOUND, "Report not found with id: " + id));
        return ReportResponse.fromEntity(report);
    }

    @Transactional
    public ReportResponse assignReport(Long id, UserPrincipal moderator) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.REPORT_NOT_FOUND, "Report not found with id: " + id));

        if (report.getStatus() != ReportStatus.PENDING) {
            throw new AppException(ErrorCode.REPORT_ALREADY_RESOLVED,
                    "Report is in status " + report.getStatus() + " and cannot be claimed");
        }

        report.setStatus(ReportStatus.INVESTIGATING);
        report.setAssignedModeratorId(moderator.getId());
        Report saved = reportRepository.save(report);

        auditLogService.logAction(
                moderator.getId(),
                "ASSIGN_REPORT",
                "REPORT",
                saved.getId(),
                "Claimed report for investigation"
        );

        return ReportResponse.fromEntity(saved);
    }

    @Transactional
    public ReportResponse resolveReport(Long id, ResolveReportRequest req, UserPrincipal moderator) {
        return resolveReport(id, req, moderator, resolveCurrentAuthHeader());
    }

    private String resolveCurrentAuthHeader() {
        try {
            var attrs = RequestContextHolder.getRequestAttributes();
            if (attrs instanceof ServletRequestAttributes sra) {
                return sra.getRequest().getHeader("Authorization");
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    @Transactional
    public ReportResponse resolveReport(Long id, ResolveReportRequest req, UserPrincipal moderator, String authHeader) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.REPORT_NOT_FOUND, "Report not found with id: " + id));

        if (report.getStatus() == ReportStatus.RESOLVED || report.getStatus() == ReportStatus.DISMISSED) {
            throw new AppException(ErrorCode.REPORT_ALREADY_RESOLVED,
                    "Report has already been finalized with status: " + report.getStatus());
        }

        boolean ban = req.getResolutionAction() == ResolutionAction.USER_TEMPORARILY_BANNED
                || req.getResolutionAction() == ResolutionAction.USER_PERMANENTLY_BANNED;
        if (ban && report.getTargetType() != ReportTargetType.USER) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ khoá được tài khoản khi báo cáo nhắm vào người dùng.");
        }
        int banDays = req.getBanDurationDays() != null ? req.getBanDurationDays() : 7;
        if (req.getResolutionAction() == ResolutionAction.USER_TEMPORARILY_BANNED && (banDays < 1 || banDays > 90)) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Khoá tạm từ 1 đến 90 ngày.");
        }
        // Cảnh cáo về tin đăng vào hồ sơ người bán: phải biết người bán trước khi đóng báo cáo.
        Long warnedSellerId = report.getTargetType() == ReportTargetType.LISTING && req.getResolutionAction() == ResolutionAction.WARNING_SENT
                ? sellerOfListing(report.getTargetId(), authHeader) : null;

        report.setStatus(ReportStatus.RESOLVED);
        report.setResolutionAction(req.getResolutionAction());
        report.setResolutionNotes(req.getResolutionNotes());
        report.setResolvedAt(LocalDateTime.now());
        report.setAssignedModeratorId(moderator.getId());

        Report saved = reportRepository.save(report);

        // If target is USER and action involves penalty, issue Penalty record
        if (report.getTargetType() == ReportTargetType.USER) {
            if (req.getResolutionAction() == ResolutionAction.USER_TEMPORARILY_BANNED) {
                penaltyService.issuePenalty(IssuePenaltyRequest.builder()
                        .userId(report.getTargetId())
                        .reportId(report.getId())
                        .penaltyType(PenaltyType.TEMPORARY_BAN)
                        .reason(req.getResolutionNotes())
                        .durationDays(banDays)
                        .build(), moderator.getId());
                lockUserInIdentityService(report.getTargetId(), req.getResolutionNotes(), banDays, authHeader);
            } else if (req.getResolutionAction() == ResolutionAction.USER_PERMANENTLY_BANNED) {
                penaltyService.issuePenalty(IssuePenaltyRequest.builder()
                        .userId(report.getTargetId())
                        .reportId(report.getId())
                        .penaltyType(PenaltyType.PERMANENT_BAN)
                        .reason(req.getResolutionNotes())
                        .build(), moderator.getId());
                lockUserInIdentityService(report.getTargetId(), req.getResolutionNotes(), null, authHeader);
            } else if (req.getResolutionAction() == ResolutionAction.WARNING_SENT) {
                penaltyService.issuePenalty(IssuePenaltyRequest.builder()
                        .userId(report.getTargetId())
                        .reportId(report.getId())
                        .penaltyType(PenaltyType.WARNING)
                        .reason(req.getResolutionNotes())
                        .build(), moderator.getId());
            }
        } else if (report.getTargetType() == ReportTargetType.LISTING
                && req.getResolutionAction() == ResolutionAction.CONTENT_REMOVED) {
            removeListingInListingService(report.getTargetId(), req.getResolutionNotes(), authHeader);
        } else if (warnedSellerId != null) {
            penaltyService.issuePenalty(IssuePenaltyRequest.builder()
                    .userId(warnedSellerId)
                    .reportId(report.getId())
                    .penaltyType(PenaltyType.WARNING)
                    .reason(req.getResolutionNotes())
                    .build(), moderator.getId());
        }

        auditLogService.logAction(
                moderator.getId(),
                "RESOLVE_REPORT",
                "REPORT",
                saved.getId(),
                "Action: " + req.getResolutionAction() + ", notes: " + req.getResolutionNotes()
        );

        return ReportResponse.fromEntity(saved);
    }

    @Transactional(readOnly = true)
    public ReportStatsResponse stats(int days) {
        if (days != 7 && days != 14 && days != 30) throw new AppException(ErrorCode.BAD_REQUEST, "Chỉ xem được 7, 14 hoặc 30 ngày.");
        LocalDate first = LocalDate.now().minusDays(days - 1L);
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (ReportStatus s : ReportStatus.values()) byStatus.put(s.name(), 0L);
        for (Object[] r : reportRepository.countGroupByStatus()) byStatus.put(((ReportStatus) r[0]).name(), (Long) r[1]);

        Map<LocalDate, Long> perDay = new TreeMap<>();
        for (int i = 0; i < days; i++) perDay.put(first.plusDays(i), 0L);
        for (Object[] r : reportRepository.countResolvedByDay(first.atStartOfDay())) perDay.computeIfPresent((LocalDate) r[0], (k, v) -> v + (Long) r[1]);

        List<ReportStatsResponse.ModeratorResolved> byModerator = reportRepository.countResolvedByModerator(first.atStartOfDay()).stream()
                .map(r -> new ReportStatsResponse.ModeratorResolved((Long) r[0], (Long) r[1], (LocalDateTime) r[2]))
                .sorted(Comparator.comparingLong(ReportStatsResponse.ModeratorResolved::resolved).reversed()).toList();
        return new ReportStatsResponse(days, byStatus,
                perDay.entrySet().stream().map(e -> new ReportStatsResponse.DailyResolved(e.getKey(), e.getValue())).toList(), byModerator);
    }

    /** days = null: khoá vĩnh viễn; có số ngày: khoá tạm, identity-service tự mở khi hết hạn. */
    private void lockUserInIdentityService(Long userId, String reason, Integer days, String authHeader) {
        if (authHeader == null || authHeader.isBlank()) return;
        String encodedReason = URLEncoder.encode(
                reason != null && !reason.isBlank() ? reason : "Vi phạm quy định cộng đồng STU",
                StandardCharsets.UTF_8);
        requireSuccess("Chưa khoá được tài khoản",
                "http://localhost:8081/api/v1/users/admin/" + userId + "/status?active=false&reason=" + encodedReason
                        + (days != null ? "&days=" + days : "") + "&permanent=" + (days == null), "", authHeader);
    }

    /** Người bán của tin; không lấy được thì ném lỗi để báo cáo chưa bị đóng. */
    private Long sellerOfListing(Long listingId, String authHeader) {
        HttpResponse<String> response;
        try {
            response = sendGetRequest("http://localhost:8082/api/v1/listings/" + listingId, authHeader);
        } catch (Exception e) {
            log.warn("Cannot read listing {} for warning: {}", listingId, e.getMessage());
            throw new AppException(ErrorCode.SERVICE_UNAVAILABLE, "Chưa lấy được người bán của tin, báo cáo vẫn chưa được xử lý. Hãy thử lại sau.");
        }
        long sellerId = 0;
        if (response.statusCode() < 400) {
            try { sellerId = JSON.readTree(response.body()).path("data").path("sellerId").asLong(0); } catch (Exception ignored) { /* xử lý bên dưới */ }
        }
        if (sellerId <= 0) {
            log.warn("Listing {} lookup returned status {}", listingId, response.statusCode());
            throw new AppException(response.statusCode() == 404 ? ErrorCode.BAD_REQUEST : ErrorCode.SERVICE_UNAVAILABLE,
                    "Không xác định được người bán của tin này nên chưa ghi cảnh cáo. Báo cáo vẫn chưa được xử lý.");
        }
        return sellerId;
    }

    HttpResponse<String> sendGetRequest(String url, String authHeader) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder()
                .uri(URI.create(url)).timeout(Duration.ofSeconds(5)).GET();
        if (authHeader != null && !authHeader.isBlank()) request.header("Authorization", authHeader);
        return HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build()
                .send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private void removeListingInListingService(Long listingId, String reason, String authHeader) {
        if (authHeader == null || authHeader.isBlank()) return;
        String body = JSON.createObjectNode()
                .put("status", "REJECTED")
                .put("reason", reason != null && !reason.isBlank() ? reason : "Vi phạm quy định đăng tin STU")
                .toString();
        requireSuccess("Chưa gỡ được tin đăng", "http://localhost:8082/api/v1/listings/" + listingId + "/moderate", body, authHeader);
    }

    /** Dịch vụ kia từ chối hoặc không gọi được thì ném lỗi để giao dịch hoàn lại, báo cáo không thành "đã giải quyết". */
    private void requireSuccess(String failure, String url, String jsonBody, String authHeader) {
        HttpResponse<String> response;
        try {
            response = sendPatchRequest(url, jsonBody, authHeader);
        } catch (Exception e) {
            log.warn("Cross-service PATCH {} failed: {}", url, e.getMessage());
            throw new AppException(ErrorCode.SERVICE_UNAVAILABLE, failure + ", báo cáo vẫn chưa được xử lý. Hãy thử lại sau.");
        }
        int status = response.statusCode();
        if (status < 400) return;
        log.warn("Cross-service PATCH {} returned status {}: {}", url, status, response.body());
        String detail = "";
        try {
            detail = JSON.readTree(response.body()).path("message").asText("");
        } catch (Exception ignored) {
            // Thân phản hồi không phải JSON: dùng câu báo chung
        }
        throw new AppException(status == 403 ? ErrorCode.FORBIDDEN : status < 500 ? ErrorCode.BAD_REQUEST : ErrorCode.SERVICE_UNAVAILABLE,
                failure + ", báo cáo vẫn chưa được xử lý. " + detail);
    }

    HttpResponse<String> sendPatchRequest(String url, String jsonBody, String authHeader) throws Exception {
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3))
                .build();
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(10)) // khoá tài khoản còn chờ ẩn tin, tối đa 8 giây
                .header("Authorization", authHeader)
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(jsonBody))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    @Transactional
    public ReportResponse dismissReport(Long id, DismissReportRequest req, UserPrincipal moderator) {
        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.REPORT_NOT_FOUND, "Report not found with id: " + id));

        if (report.getStatus() == ReportStatus.RESOLVED || report.getStatus() == ReportStatus.DISMISSED) {
            throw new AppException(ErrorCode.REPORT_ALREADY_RESOLVED,
                    "Report has already been finalized with status: " + report.getStatus());
        }

        report.setStatus(ReportStatus.DISMISSED);
        report.setResolutionAction(ResolutionAction.NO_ACTION);
        report.setResolutionNotes(req.getResolutionNotes());
        report.setResolvedAt(LocalDateTime.now());
        report.setAssignedModeratorId(moderator.getId());

        Report saved = reportRepository.save(report);

        auditLogService.logAction(
                moderator.getId(),
                "DISMISS_REPORT",
                "REPORT",
                saved.getId(),
                "Dismissed: " + req.getResolutionNotes()
        );

        return ReportResponse.fromEntity(saved);
    }
}
