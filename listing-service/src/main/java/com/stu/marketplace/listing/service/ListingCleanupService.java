package com.stu.marketplace.listing.service;

import com.stu.marketplace.listing.entity.Listing;
import com.stu.marketplace.listing.entity.ListingImage;
import com.stu.marketplace.listing.entity.ListingStatus;
import com.stu.marketplace.listing.repository.ListingImageRepository;
import com.stu.marketplace.listing.repository.ListingRepository;
import com.stu.marketplace.listing.repository.ListingStatusHistoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.function.Supplier;

/** Xoá hẳn khỏi database; identity-service gọi vào theo lịch hoặc khi quản trị viên bấm dọn. */
@Slf4j
@Service
@RequiredArgsConstructor
public class ListingCleanupService {

    static final int RETENTION_DAYS = 30;

    public record DueListing(Long id, String title, Long sellerId, LocalDateTime hiddenAt) {}

    private final ListingRepository listingRepository;
    private final ListingStatusHistoryRepository historyRepository;
    private final ListingImageRepository imageRepository;
    private final ListingMediaService mediaService;
    private final TransactionTemplate transaction;

    @Transactional(readOnly = true)
    public List<DueListing> due(Set<Long> keepSellers) {
        return listingRepository.findByStatusAndUpdatedAtBeforeOrderByUpdatedAt(ListingStatus.HIDDEN, cutoff()).stream()
                .filter(l -> !keepSellers.contains(l.getSellerId()))
                .map(l -> new DueListing(l.getId(), l.getTitle(), l.getSellerId(), l.getUpdatedAt()))
                .toList();
    }

    /** keepSellers: người đang bị tạm khoá, tin của họ bị ẩn không do họ muốn nên không xoá. */
    public int purgeHidden(Set<Long> keepSellers) {
        return purge(() -> listingRepository.lockForCleanup(ListingStatus.HIDDEN, cutoff()).stream()
                .filter(l -> !keepSellers.contains(l.getSellerId())).toList());
    }

    /** Tài khoản bị xoá: bỏ mọi tin còn lại, trừ SOLD/REMOVED giữ để đối chiếu giao dịch và báo cáo. */
    public int purgeSeller(Long sellerId) {
        return purge(() -> listingRepository.findBySellerIdAndStatusNotIn(sellerId, List.of(ListingStatus.SOLD, ListingStatus.REMOVED)));
    }

    private int purge(Supplier<List<Listing>> find) {
        List<Listing> purged = transaction.execute(tx -> {
            List<Listing> listings = find.get();
            for (Listing listing : listings) {
                listing.getImages().size(); // nạp trước khi xoá để còn biết file ảnh, video
                historyRepository.deleteByListingId(listing.getId());
                listingRepository.delete(listing);
            }
            return listings;
        });
        // Xoá file sau khi commit, và chỉ khi không tin nào khác còn dùng.
        purged.stream().flatMap(l -> l.getImages().stream()).map(ListingImage::getStorageKey)
                .filter(ListingMediaService::isStoredUrl)
                .filter(url -> !imageRepository.existsByStorageKey(url))
                .forEach(mediaService::deleteIfStored);
        log.info("Cleanup removed {} listings", purged.size());
        return purged.size();
    }

    private static LocalDateTime cutoff() {
        return LocalDateTime.now().minusDays(RETENTION_DAYS);
    }
}
