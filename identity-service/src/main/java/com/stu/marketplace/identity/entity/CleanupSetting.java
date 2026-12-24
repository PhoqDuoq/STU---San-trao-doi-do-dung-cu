package com.stu.marketplace.identity.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Một dòng duy nhất (id = 1): quản trị viên có bật tự dọn hay không, và lịch dọn. */
@Entity
@Table(name = "cleanup_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CleanupSetting {

    public static final long ID = 1L;

    @Id
    private Long id;

    @Column(name = "auto_enabled", nullable = false)
    private boolean autoEnabled;

    /** Biểu thức cron của Spring, giờ Việt Nam. */
    @Column(name = "auto_cron", length = 50)
    private String cron;

    /** Lần tự dọn hoặc lần đổi lịch gần nhất; lần dọn kế tiếp tính từ mốc này. */
    @Column(name = "last_auto_at")
    private LocalDateTime lastAutoAt;
}
