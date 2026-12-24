package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.interaction.dto.CreateReviewRequest;
import com.stu.marketplace.interaction.dto.PagedResponse;
import com.stu.marketplace.interaction.dto.ReviewResponse;
import com.stu.marketplace.interaction.dto.ReviewSummaryResponse;
import com.stu.marketplace.interaction.dto.ReviewTaskResponse;
import com.stu.marketplace.interaction.entity.Conversation;
import com.stu.marketplace.interaction.repository.ConversationRepository;
import org.springframework.dao.DataIntegrityViolationException;
import com.stu.marketplace.interaction.entity.Review;
import com.stu.marketplace.interaction.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Đánh giá sau giao dịch: mỗi người đánh giá người kia đúng một lần cho mỗi cuộc trò chuyện đã hoàn tất. */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ConversationRepository conversationRepository;

    /** shortcut: không phân trang, một sinh viên có ít giao dịch; nâng lên phân trang nếu vượt 100 dòng. */
    private static final Pageable TASK_LIMIT = PageRequest.of(0, 100);

    @Transactional
    public ReviewResponse submitReview(Long reviewerId, CreateReviewRequest request) {
        Conversation conversation = conversationRepository.findById(request.getConversationId())
                .orElseThrow(() -> new AppException(ErrorCode.CONVERSATION_NOT_FOUND));
        boolean isBuyer = conversation.getBuyerId().equals(reviewerId);
        if (!isBuyer && !conversation.getSellerId().equals(reviewerId)) {
            throw new AppException(ErrorCode.FORBIDDEN, "You are not a participant in this transaction");
        }
        if (conversation.getCompletedAt() == null) {
            throw new AppException(ErrorCode.TRANSACTION_NOT_COMPLETED, "Giao dịch chưa hoàn tất");
        }
        if (request.getRating() < 1 || request.getRating() > 5) {
            throw new AppException(ErrorCode.BAD_REQUEST, "Rating must be between 1 and 5");
        }
        if (reviewRepository.existsByReviewerIdAndConversationId(reviewerId, conversation.getId())) {
            throw new AppException(ErrorCode.REVIEW_ALREADY_SUBMITTED);
        }
        String comment = request.getComment() == null ? null : request.getComment().trim();
        Review review = Review.builder()
                .reviewerId(reviewerId)
                .revieweeId(isBuyer ? conversation.getSellerId() : conversation.getBuyerId())
                .conversationId(conversation.getId())
                .rating(request.getRating())
                .comment(comment == null || comment.isEmpty() ? null : comment)
                .build();
        try {
            // saveAndFlush để unique key (reviewer_id, conversation_id) bắt được hai request gửi song song.
            Review saved = reviewRepository.saveAndFlush(review);
            log.info("User {} reviewed user {} on conversation {} with {} stars",
                    reviewerId, saved.getRevieweeId(), conversation.getId(), request.getRating());
            return mapToResponse(saved);
        } catch (DataIntegrityViolationException e) {
            throw new AppException(ErrorCode.REVIEW_ALREADY_SUBMITTED);
        }
    }

    /** Giao dịch đã hoàn tất mà tôi chưa đánh giá. */
    @Transactional(readOnly = true)
    public List<ReviewTaskResponse> getPendingReviews(Long userId) {
        return conversationRepository.findPendingReviews(userId, TASK_LIMIT).stream()
                .map(c -> task(c, userId, null))
                .toList();
    }

    /** Đánh giá tôi đã viết, mới nhất trước. */
    @Transactional(readOnly = true)
    public List<ReviewTaskResponse> getMyReviews(Long userId) {
        List<Review> reviews = reviewRepository.findByReviewerIdOrderByCreatedAtDesc(userId, TASK_LIMIT);
        Map<Long, Conversation> conversations = conversationRepository.findAllById(reviews.stream().map(Review::getConversationId).toList())
                .stream().collect(Collectors.toMap(Conversation::getId, c -> c));
        return reviews.stream()
                .filter(r -> conversations.containsKey(r.getConversationId()))
                .map(r -> task(conversations.get(r.getConversationId()), userId, r))
                .toList();
    }

    private ReviewTaskResponse task(Conversation c, Long userId, Review review) {
        boolean iAmBuyer = c.getBuyerId().equals(userId);
        return new ReviewTaskResponse(c.getId(), c.getListingId(), iAmBuyer ? c.getSellerId() : c.getBuyerId(),
                iAmBuyer ? "SELLER" : "BUYER", c.getCompletedAt(),
                review == null ? null : review.getRating(), review == null ? null : review.getComment(),
                review == null ? null : review.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public PagedResponse<ReviewResponse> getReviewsForUser(Long userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<Review> reviewPage = reviewRepository.findByRevieweeIdOrderByCreatedAtDesc(userId, pageable);

        List<ReviewResponse> content = reviewPage.getContent().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());

        return PagedResponse.<ReviewResponse>builder()
                .content(content)
                .page(reviewPage.getNumber())
                .size(reviewPage.getSize())
                .totalElements(reviewPage.getTotalElements())
                .totalPages(reviewPage.getTotalPages())
                .last(reviewPage.isLast())
                .build();
    }

    @Transactional(readOnly = true)
    public ReviewSummaryResponse getReviewSummaryForUser(Long userId) {
        List<Review> reviews = reviewRepository.findByRevieweeId(userId);

        Map<Integer, Long> breakdown = new HashMap<>();
        for (int i = 1; i <= 5; i++) {
            breakdown.put(i, 0L);
        }

        for (Review r : reviews) {
            int rating = r.getRating();
            breakdown.put(rating, breakdown.getOrDefault(rating, 0L) + 1);
        }

        Double avg = reviewRepository.calculateAverageRating(userId);
        Double roundedAvg = 0.0;
        if (avg != null) {
            roundedAvg = BigDecimal.valueOf(avg).setScale(1, RoundingMode.HALF_UP).doubleValue();
        }

        return ReviewSummaryResponse.builder()
                .userId(userId)
                .averageRating(roundedAvg)
                .totalReviews(reviews.size())
                .ratingBreakdown(breakdown)
                .build();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> getReviewsByConversation(Long conversationId) {
        return reviewRepository.findByConversationId(conversationId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    private ReviewResponse mapToResponse(Review review) {
        return ReviewResponse.builder()
                .id(review.getId())
                .reviewerId(review.getReviewerId())
                .revieweeId(review.getRevieweeId())
                .conversationId(review.getConversationId())
                .rating(review.getRating())
                .comment(review.getComment())
                .createdAt(review.getCreatedAt())
                .build();
    }
}
