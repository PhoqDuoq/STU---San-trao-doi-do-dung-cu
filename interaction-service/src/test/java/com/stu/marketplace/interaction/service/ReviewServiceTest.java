package com.stu.marketplace.interaction.service;

import com.stu.marketplace.common.exception.AppException;
import com.stu.marketplace.common.exception.ErrorCode;
import com.stu.marketplace.interaction.dto.CreateReviewRequest;
import com.stu.marketplace.interaction.dto.PagedResponse;
import com.stu.marketplace.interaction.dto.ReviewResponse;
import com.stu.marketplace.interaction.dto.ReviewSummaryResponse;
import com.stu.marketplace.interaction.dto.ReviewTaskResponse;
import com.stu.marketplace.interaction.entity.Conversation;
import com.stu.marketplace.interaction.entity.Review;
import com.stu.marketplace.interaction.repository.ConversationRepository;
import com.stu.marketplace.interaction.repository.ReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.dao.DataIntegrityViolationException;
import org.mockito.ArgumentCaptor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    @Mock
    private ReviewRepository reviewRepository;

    @Mock
    private ConversationRepository conversationRepository;

    @InjectMocks
    private ReviewService reviewService;

    private Review sampleReview;
    private Conversation completed;

    @BeforeEach
    void setUp() {
        // Người mua 10, người bán 20, tin 7, đã hoàn tất.
        completed = Conversation.builder().id(500L).listingId(7L).buyerId(10L).sellerId(20L).completedAt(LocalDateTime.now()).build();
        sampleReview = Review.builder()
                .id(1L)
                .reviewerId(10L)
                .revieweeId(20L)
                .conversationId(500L)
                .rating(5)
                .comment("Very good student, punctual and polite!")
                .createdAt(LocalDateTime.now())
                .build();
    }

    private static CreateReviewRequest request(int rating, String comment) {
        return CreateReviewRequest.builder().conversationId(500L).rating(rating).comment(comment).build();
    }

    @Test
    @DisplayName("submitReview: reviewee is derived as the other party and blank comment becomes null")
    void testSubmitReview_Success() {
        when(conversationRepository.findById(500L)).thenReturn(Optional.of(completed));
        when(reviewRepository.existsByReviewerIdAndConversationId(10L, 500L)).thenReturn(false);
        when(reviewRepository.saveAndFlush(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        ReviewResponse response = reviewService.submitReview(10L, request(4, "   "));

        ArgumentCaptor<Review> saved = ArgumentCaptor.forClass(Review.class);
        verify(reviewRepository).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getRevieweeId()).isEqualTo(20L);
        assertThat(saved.getValue().getComment()).isNull();
        assertThat(response.getReviewerId()).isEqualTo(10L);
        assertThat(response.getConversationId()).isEqualTo(500L);
        assertThat(response.getRating()).isEqualTo(4);
    }

    @Test
    @DisplayName("submitReview: seller reviewing derives the buyer as reviewee and trims the comment")
    void testSubmitReview_SellerReviewsBuyer() {
        when(conversationRepository.findById(500L)).thenReturn(Optional.of(completed));
        when(reviewRepository.saveAndFlush(any(Review.class))).thenAnswer(inv -> inv.getArgument(0));

        ReviewResponse response = reviewService.submitReview(20L, request(5, "  Đúng hẹn  "));

        assertThat(response.getRevieweeId()).isEqualTo(10L);
        assertThat(response.getComment()).isEqualTo("Đúng hẹn");
    }

    @Test
    @DisplayName("submitReview: unknown conversation is 404")
    void testSubmitReview_NotFound() {
        when(conversationRepository.findById(500L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> reviewService.submitReview(10L, request(5, null)))
                .isInstanceOf(AppException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.CONVERSATION_NOT_FOUND);
    }

    @Test
    @DisplayName("submitReview: someone outside the conversation is 403")
    void testSubmitReview_Outsider_Forbidden() {
        when(conversationRepository.findById(500L)).thenReturn(Optional.of(completed));
        assertThatThrownBy(() -> reviewService.submitReview(99L, request(5, null)))
                .isInstanceOf(AppException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.FORBIDDEN);
        verify(reviewRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("submitReview: conversation not completed is 400")
    void testSubmitReview_NotCompleted() {
        completed.setCompletedAt(null);
        when(conversationRepository.findById(500L)).thenReturn(Optional.of(completed));
        assertThatThrownBy(() -> reviewService.submitReview(10L, request(5, null)))
                .isInstanceOf(AppException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.TRANSACTION_NOT_COMPLETED);
        verify(reviewRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("submitReview: second review of the same conversation is 409")
    void testSubmitReview_Duplicate_ThrowsConflict() {
        when(conversationRepository.findById(500L)).thenReturn(Optional.of(completed));
        when(reviewRepository.existsByReviewerIdAndConversationId(10L, 500L)).thenReturn(true);
        assertThatThrownBy(() -> reviewService.submitReview(10L, request(5, null)))
                .isInstanceOf(AppException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.REVIEW_ALREADY_SUBMITTED);
        verify(reviewRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("submitReview: concurrent duplicate caught by the unique key is 409")
    void testSubmitReview_ConcurrentDuplicate_ThrowsConflict() {
        when(conversationRepository.findById(500L)).thenReturn(Optional.of(completed));
        when(reviewRepository.saveAndFlush(any(Review.class))).thenThrow(new DataIntegrityViolationException("uk_reviewer_conversation"));
        assertThatThrownBy(() -> reviewService.submitReview(10L, request(5, null)))
                .isInstanceOf(AppException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.REVIEW_ALREADY_SUBMITTED);
    }

    @Test
    @DisplayName("submitReview: rating out of range 1..5 is 400")
    void testSubmitReview_InvalidRating_ThrowsBadRequest() {
        when(conversationRepository.findById(500L)).thenReturn(Optional.of(completed));
        assertThatThrownBy(() -> reviewService.submitReview(10L, request(6, null)))
                .isInstanceOf(AppException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BAD_REQUEST);
        verify(reviewRepository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("getPendingReviews: role is the other party's role")
    void testGetPendingReviews_Roles() {
        when(conversationRepository.findPendingReviews(eq(10L), any())).thenReturn(List.of(completed));
        when(conversationRepository.findPendingReviews(eq(20L), any())).thenReturn(List.of(completed));

        ReviewTaskResponse asBuyer = reviewService.getPendingReviews(10L).get(0);
        ReviewTaskResponse asSeller = reviewService.getPendingReviews(20L).get(0);

        assertThat(asBuyer.role()).isEqualTo("SELLER");
        assertThat(asBuyer.otherUserId()).isEqualTo(20L);
        assertThat(asBuyer.rating()).isNull();
        assertThat(asSeller.role()).isEqualTo("BUYER");
        assertThat(asSeller.otherUserId()).isEqualTo(10L);
    }

    @Test
    @DisplayName("getMyReviews: returns my reviews with listing, other party and rating")
    void testGetMyReviews() {
        when(reviewRepository.findByReviewerIdOrderByCreatedAtDesc(eq(10L), any())).thenReturn(List.of(sampleReview));
        when(conversationRepository.findAllById(List.of(500L))).thenReturn(List.of(completed));

        List<ReviewTaskResponse> mine = reviewService.getMyReviews(10L);

        assertThat(mine).singleElement().satisfies(r -> {
            assertThat(r.listingId()).isEqualTo(7L);
            assertThat(r.otherUserId()).isEqualTo(20L);
            assertThat(r.role()).isEqualTo("SELLER");
            assertThat(r.rating()).isEqualTo(5);
        });
    }

    @Test
    @DisplayName("getReviewsForUser should return paginated reviews")
    void testGetReviewsForUser_Success() {
        Page<Review> page = new PageImpl<>(List.of(sampleReview), PageRequest.of(0, 10), 1);
        when(reviewRepository.findByRevieweeIdOrderByCreatedAtDesc(eq(20L), any())).thenReturn(page);

        PagedResponse<ReviewResponse> response = reviewService.getReviewsForUser(20L, 0, 10);

        assertThat(response.getContent()).hasSize(1);
        assertThat(response.getContent().get(0).getRevieweeId()).isEqualTo(20L);
    }

    @Test
    @DisplayName("getReviewSummaryForUser should return average rating and star breakdown")
    void testGetReviewSummaryForUser_Success() {
        when(reviewRepository.findByRevieweeId(20L)).thenReturn(List.of(sampleReview));
        when(reviewRepository.calculateAverageRating(20L)).thenReturn(5.0);

        ReviewSummaryResponse summary = reviewService.getReviewSummaryForUser(20L);

        assertThat(summary.getUserId()).isEqualTo(20L);
        assertThat(summary.getAverageRating()).isEqualTo(5.0);
        assertThat(summary.getTotalReviews()).isEqualTo(1);
        assertThat(summary.getRatingBreakdown().get(5)).isEqualTo(1L);
    }

    @Test
    @DisplayName("getReviewsByConversation should return all reviews for the conversation")
    void testGetReviewsByConversation_Success() {
        when(reviewRepository.findByConversationId(500L)).thenReturn(List.of(sampleReview));

        List<ReviewResponse> list = reviewService.getReviewsByConversation(500L);

        assertThat(list).hasSize(1);
        assertThat(list.get(0).getConversationId()).isEqualTo(500L);
    }
}
