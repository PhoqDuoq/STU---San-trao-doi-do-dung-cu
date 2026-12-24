package com.stu.marketplace.listing.repository;

import com.stu.marketplace.listing.entity.ListingStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Repository
public interface ListingStatusHistoryRepository extends JpaRepository<ListingStatusHistory, Long> {

    List<ListingStatusHistory> findByListingIdOrderByCreatedAtDesc(Long listingId);

    /** Lịch sử của nhiều tin trong một query, mới nhất trước. */
    @Query("select h from ListingStatusHistory h where h.listing.id in :ids order by h.createdAt desc, h.id desc")
    List<ListingStatusHistory> findNewestFirstByListingIds(@Param("ids") Collection<Long> ids);

    /** Lượt xét tin của nhân sự: chờ duyệt → hiển thị/từ chối. Mỗi dòng: [LocalDate, String toStatus, Long]. */
    @Query("select cast(h.createdAt as LocalDate), h.toStatus, count(h) from ListingStatusHistory h"
            + " where h.fromStatus = 'PENDING_REVIEW' and h.toStatus in ('PUBLISHED', 'REJECTED') and h.createdAt >= :since"
            + " group by cast(h.createdAt as LocalDate), h.toStatus")
    List<Object[]> countReviewsByDay(@Param("since") LocalDateTime since);

    /** [Long actorId, Long số lượt xét, LocalDateTime lần gần nhất]. */
    @Query("select h.actorId, count(h), max(h.createdAt) from ListingStatusHistory h"
            + " where h.fromStatus = 'PENDING_REVIEW' and h.toStatus in ('PUBLISHED', 'REJECTED') and h.createdAt >= :since"
            + " group by h.actorId")
    List<Object[]> countReviewsByActor(@Param("since") LocalDateTime since);

    /** [Long rootCategoryId, String toStatus, Long]. */
    @Query("select function('fn_root_category', t.categoryId), t.toStatus, sum(t.total) from ("
            + "select h.listing.category.id as categoryId, h.toStatus as toStatus, count(h) as total from ListingStatusHistory h"
            + " where h.fromStatus = 'PENDING_REVIEW' and h.toStatus in ('PUBLISHED', 'REJECTED') and h.createdAt >= :since"
            + " group by h.listing.category.id, h.toStatus) t"
            + " group by function('fn_root_category', t.categoryId), t.toStatus")
    List<Object[]> countReviewsByRootCategory(@Param("since") LocalDateTime since);

    /** Việc nhân sự làm trên tin: duyệt, từ chối, gỡ (không gồm người bán tự ẩn/hiện hay hệ thống ẩn khi ngừng tài khoản). */
    @Query(value = "select h from ListingStatusHistory h join fetch h.listing where " + STAFF_ACTION + " order by h.createdAt desc, h.id desc",
            countQuery = "select count(h) from ListingStatusHistory h where " + STAFF_ACTION)
    Page<ListingStatusHistory> findStaffActions(Pageable pageable);

    String STAFF_ACTION = "((h.fromStatus = 'PENDING_REVIEW' and h.toStatus in ('PUBLISHED', 'REJECTED'))"
            + " or (h.fromStatus in ('PUBLISHED', 'HIDDEN') and h.toStatus = 'REJECTED'))";

    @Modifying
    @Query("delete from ListingStatusHistory h where h.listing.id = :listingId")
    void deleteByListingId(@Param("listingId") Long listingId);
}
