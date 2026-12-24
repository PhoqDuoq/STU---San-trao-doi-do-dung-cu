package com.stu.marketplace.interaction.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Lịch sử xem tin của một tài khoản (tối đa 30 dòng/người, xem ActivityService). */
@Entity
@Table(name = "listing_views")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ListingView {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "listing_id", nullable = false)
    private Long listingId;

    @Column(name = "category_id")
    private Long categoryId;

    @Column(name = "viewed_at", nullable = false)
    private LocalDateTime viewedAt;
}
