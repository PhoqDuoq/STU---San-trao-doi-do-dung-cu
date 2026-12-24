package com.stu.marketplace.transaction.repository;

import com.stu.marketplace.transaction.entity.Transaction;
import com.stu.marketplace.transaction.entity.TransactionStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long>, JpaSpecificationExecutor<Transaction> {

    Page<Transaction> findByBuyerIdOrderByCreatedAtDesc(Long buyerId, Pageable pageable);

    Page<Transaction> findBySellerIdOrderByCreatedAtDesc(Long sellerId, Pageable pageable);

    @Query("SELECT t FROM Transaction t WHERE (t.buyerId = :userId OR t.sellerId = :userId) ORDER BY t.createdAt DESC")
    Page<Transaction> findByUserId(@Param("userId") Long userId, Pageable pageable);

    @Query("SELECT t FROM Transaction t WHERE (t.buyerId = :userId OR t.sellerId = :userId) AND t.status = :status ORDER BY t.createdAt DESC")
    Page<Transaction> findByUserIdAndStatus(@Param("userId") Long userId, @Param("status") TransactionStatus status, Pageable pageable);

    Page<Transaction> findByStatusOrderByCreatedAtDesc(TransactionStatus status, Pageable pageable);

    /** Giao dịch từng bị tranh chấp (có mốc DISPUTED trong timeline) và nay đã kết thúc. */
    @Query("SELECT t FROM Transaction t WHERE t.status IN :statuses AND EXISTS "
            + "(SELECT 1 FROM TransactionTimeline tl WHERE tl.transaction = t AND tl.status = com.stu.marketplace.transaction.entity.TransactionStatus.DISPUTED) "
            + "ORDER BY t.updatedAt DESC")
    Page<Transaction> findResolvedDisputes(@Param("statuses") Collection<TransactionStatus> statuses, Pageable pageable);
}
