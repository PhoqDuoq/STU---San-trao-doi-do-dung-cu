package com.stu.marketplace.interaction.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "reviews", uniqueConstraints = {
    @UniqueConstraint(name = "uk_reviewer_conversation", columnNames = {"reviewer_id", "conversation_id"})
}, indexes = {
    @Index(name = "idx_reviews_reviewee", columnList = "reviewee_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reviewer_id", nullable = false)
    private Long reviewerId;

    @Column(name = "reviewee_id", nullable = false)
    private Long revieweeId;

    /** Cuộc trò chuyện đã hoàn tất đóng vai giao dịch. */
    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;

    @Column(name = "rating", nullable = false)
    private Integer rating;

    @Column(columnDefinition = "text")
    private String comment;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
