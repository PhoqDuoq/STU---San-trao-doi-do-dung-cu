package com.stu.marketplace.listing.repository;

import com.stu.marketplace.listing.entity.Listing;
import com.stu.marketplace.listing.entity.ListingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ListingRepository extends JpaRepository<Listing, Long>, JpaSpecificationExecutor<Listing> {

    Page<Listing> findBySellerIdOrderByCreatedAtDesc(Long sellerId, Pageable pageable);

    Page<Listing> findByStatusOrderByCreatedAtDesc(ListingStatus status, Pageable pageable);

    Optional<Listing> findByIdAndSellerId(Long id, Long sellerId);

    Page<Listing> findBySellerIdAndStatusInOrderByCreatedAtDesc(Long sellerId, Collection<ListingStatus> statuses, Pageable pageable);

    List<Listing> findBySellerIdAndStatusIn(Long sellerId, Collection<ListingStatus> statuses);

    List<Listing> findBySellerIdAndStatusNotIn(Long sellerId, Collection<ListingStatus> statuses);

    List<Listing> findByStatusAndUpdatedAtBeforeOrderByUpdatedAt(ListingStatus status, LocalDateTime before);

    /** Khoá dòng khi dọn: người bán vừa hiện lại tin thì tin đó không bị xoá nữa. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from Listing l where l.status = :status and l.updatedAt < :before")
    List<Listing> lockForCleanup(@Param("status") ListingStatus status, @Param("before") LocalDateTime before);

    /** Khoá dòng khi duyệt/gỡ: hai người xét cùng một tin thì người sau thấy trạng thái mới, không ghi đè. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from Listing l where l.id = :id")
    Optional<Listing> findForModeration(@Param("id") Long id);

    /** [ListingStatus, Long] toàn sàn. */
    @Query("select l.status, count(l) from Listing l group by l.status")
    List<Object[]> countGroupByStatus();

    /** [Long rootCategoryId, Long], tin của danh mục con tính vào gốc. fn_root_category: docs/database/migrations/2026-12-24_stored_routines.sql. */
    // Đếm theo danh mục trước rồi mới gọi function, để function chạy mỗi danh mục một lần chứ không phải mỗi tin một lần.
    @Query("select function('fn_root_category', t.categoryId), sum(t.total)"
            + " from (select l.category.id as categoryId, count(l) as total from Listing l where l.status = :status group by l.category.id) t"
            + " group by function('fn_root_category', t.categoryId)")
    List<Object[]> countByRootCategoryWithStatus(@Param("status") ListingStatus status);

    /** [Long sellerId, Long] mọi tin trừ đã xoá, nhiều nhất trước. */
    @Query("select l.sellerId, count(l) from Listing l where l.status <> :excluded group by l.sellerId order by count(l) desc")
    List<Object[]> countBySeller(@Param("excluded") ListingStatus excluded);

    /** Mỗi dòng: [ListingStatus, Long số tin] của một người bán. */
    @Query("select l.status, count(l) from Listing l where l.sellerId = :sellerId group by l.status")
    List<Object[]> countBySellerGroupByStatus(@Param("sellerId") Long sellerId);
}
