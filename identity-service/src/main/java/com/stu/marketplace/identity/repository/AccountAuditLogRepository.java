package com.stu.marketplace.identity.repository;

import com.stu.marketplace.identity.entity.AccountAuditLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AccountAuditLogRepository extends JpaRepository<AccountAuditLog, Long> {

    List<AccountAuditLog> findTop50ByOrderByCreatedAtDesc();

    Page<AccountAuditLog> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
