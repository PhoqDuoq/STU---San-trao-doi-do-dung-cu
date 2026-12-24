package com.stu.marketplace.interaction.repository;

import com.stu.marketplace.interaction.entity.ListingView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface ListingViewRepository extends JpaRepository<ListingView, Long> {

    /** Ghi lượt xem và chỉ giữ {@code keep} tin mới nhất; định nghĩa ở docs/database/migrations/2026-12-24_stored_routines.sql. */
    @Modifying
    @Query(value = "CALL sp_record_view(:userId, :listingId, :categoryId, :now, :keep)", nativeQuery = true)
    void recordView(@Param("userId") Long userId, @Param("listingId") Long listingId, @Param("categoryId") Long categoryId,
                    @Param("now") LocalDateTime now, @Param("keep") int keep);

    List<ListingView> findByUserIdOrderByViewedAtDescIdDesc(Long userId);

    void deleteByUserId(Long userId);

    /** Mỗi dòng: [listingId, số lượt xem]. */
    @Query("select v.listingId, count(v) from ListingView v where v.listingId in :ids group by v.listingId")
    List<Object[]> countByListingIds(@Param("ids") Collection<Long> ids);
}
