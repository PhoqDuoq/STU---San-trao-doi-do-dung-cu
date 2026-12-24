package com.stu.marketplace.interaction.repository;

import com.stu.marketplace.interaction.entity.ListingView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;

import java.util.List;
import java.util.Optional;

public interface ListingViewRepository extends JpaRepository<ListingView, Long> {

    Optional<ListingView> findByUserIdAndListingId(Long userId, Long listingId);

    List<ListingView> findByUserIdOrderByViewedAtDescIdDesc(Long userId);

    void deleteByUserId(Long userId);

    /** Mỗi dòng: [listingId, số lượt xem]. */
    @Query("select v.listingId, count(v) from ListingView v where v.listingId in :ids group by v.listingId")
    List<Object[]> countByListingIds(@Param("ids") Collection<Long> ids);
}
