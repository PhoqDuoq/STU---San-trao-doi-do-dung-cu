package com.stu.marketplace.identity.repository;

import com.stu.marketplace.identity.entity.CleanupSetting;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CleanupSettingRepository extends JpaRepository<CleanupSetting, Long> {
}
