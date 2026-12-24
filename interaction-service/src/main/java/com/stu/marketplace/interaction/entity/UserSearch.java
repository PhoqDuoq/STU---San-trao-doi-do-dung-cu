package com.stu.marketplace.interaction.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Từ khóa tìm gần đây (RECENT, tối đa 5) hoặc tìm kiếm đã lưu (SAVED, tối đa 10) của một tài khoản. */
@Entity
@Table(name = "user_searches")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserSearch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 10)
    private String kind;

    @Column(nullable = false, length = 120)
    private String label;

    @Column(name = "`query`", nullable = false, length = 500)
    private String query;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
