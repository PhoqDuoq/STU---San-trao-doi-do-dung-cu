package com.stu.marketplace.interaction.repository;

import com.stu.marketplace.interaction.entity.Conversation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    Optional<Conversation> findByListingIdAndBuyerIdAndSellerId(Long listingId, Long buyerId, Long sellerId);

    @Query("SELECT c FROM Conversation c WHERE c.buyerId = :userId OR c.sellerId = :userId ORDER BY c.lastMessageAt DESC")
    Page<Conversation> findByUserParticipation(@Param("userId") Long userId, Pageable pageable);

    long countBySellerIdAndCreatedAtGreaterThanEqual(Long sellerId, LocalDateTime since);

    /** Hội thoại người bán đã có ít nhất 1 tin nhắn; đếm bằng EXISTS, không tải tin nhắn. */
    @Query("SELECT COUNT(c) FROM Conversation c WHERE c.sellerId = :sellerId AND c.createdAt >= :since " +
           "AND EXISTS (SELECT m.id FROM Message m WHERE m.conversation = c AND m.senderId = :sellerId)")
    long countRespondedBySeller(@Param("sellerId") Long sellerId, @Param("since") LocalDateTime since);

    /** Mỗi dòng: [listingId, số hội thoại]. */
    @Query("SELECT c.listingId, COUNT(c) FROM Conversation c WHERE c.listingId IN :ids GROUP BY c.listingId")
    List<Object[]> countByListingIds(@Param("ids") Collection<Long> ids);

    boolean existsByListingIdAndCompletedAtIsNotNullAndIdNot(Long listingId, Long id);

    List<Conversation> findByListingIdAndSellerIdOrderByLastMessageAtDesc(Long listingId, Long sellerId);

    /** Giao dịch đã hoàn tất mà tôi là một bên và chưa đánh giá. */
    @Query("SELECT c FROM Conversation c WHERE c.completedAt IS NOT NULL AND (c.buyerId = :userId OR c.sellerId = :userId) " +
           "AND NOT EXISTS (SELECT r.id FROM Review r WHERE r.reviewerId = :userId AND r.conversationId = c.id) ORDER BY c.completedAt DESC")
    List<Conversation> findPendingReviews(@Param("userId") Long userId, Pageable pageable);
}
