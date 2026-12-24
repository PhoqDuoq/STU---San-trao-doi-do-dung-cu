package com.stu.marketplace.moderation.repository;

import com.stu.marketplace.moderation.entity.Report;
import com.stu.marketplace.moderation.entity.ReportStatus;
import com.stu.marketplace.moderation.entity.ReportTargetType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Repository
public interface ReportRepository extends JpaRepository<Report, Long> {

    Page<Report> findByStatus(ReportStatus status, Pageable pageable);

    Page<Report> findByTargetType(ReportTargetType targetType, Pageable pageable);

    Page<Report> findByStatusAndTargetType(ReportStatus status, ReportTargetType targetType, Pageable pageable);

    Page<Report> findByReporterId(Long reporterId, Pageable pageable);

    /** [ReportStatus, Long]. */
    @Query("select r.status, count(r) from Report r group by r.status")
    List<Object[]> countGroupByStatus();

    /** Báo cáo đã xử lý xong (giải quyết hoặc bác bỏ) theo ngày: [LocalDate, Long]. */
    @Query("select cast(r.resolvedAt as LocalDate), count(r) from Report r where r.resolvedAt >= :since group by cast(r.resolvedAt as LocalDate)")
    List<Object[]> countResolvedByDay(@Param("since") LocalDateTime since);

    /** [Long moderatorId, Long, LocalDateTime lần gần nhất]. */
    @Query("select r.assignedModeratorId, count(r), max(r.resolvedAt) from Report r"
            + " where r.resolvedAt >= :since and r.assignedModeratorId is not null group by r.assignedModeratorId")
    List<Object[]> countResolvedByModerator(@Param("since") LocalDateTime since);

    boolean existsByReporterIdAndTargetTypeAndTargetIdAndStatusIn(
            Long reporterId,
            ReportTargetType targetType,
            Long targetId,
            Collection<ReportStatus> statuses
    );
}
