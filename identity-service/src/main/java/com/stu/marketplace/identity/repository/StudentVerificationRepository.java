package com.stu.marketplace.identity.repository;

import com.stu.marketplace.identity.entity.StudentVerification;
import com.stu.marketplace.identity.entity.StudentVerificationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StudentVerificationRepository extends JpaRepository<StudentVerification, Long> {

    List<StudentVerification> findByUserIdOrderByCreatedAtDesc(Long userId);

    boolean existsByUserIdAndStatus(Long userId, StudentVerificationStatus status);

    List<StudentVerification> findByStatusOrderByCreatedAtAsc(StudentVerificationStatus status);

    @Modifying
    @Query("delete from StudentVerification x where x.user.id = :userId")
    void deleteAllOfUser(@Param("userId") Long userId);
}
