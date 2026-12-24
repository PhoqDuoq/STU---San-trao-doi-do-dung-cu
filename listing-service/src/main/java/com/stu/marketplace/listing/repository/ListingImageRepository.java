package com.stu.marketplace.listing.repository;

import com.stu.marketplace.listing.entity.ListingImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ListingImageRepository extends JpaRepository<ListingImage, Long> {

    void deleteByListingId(Long listingId);

    boolean existsByStorageKey(String storageKey);
}
