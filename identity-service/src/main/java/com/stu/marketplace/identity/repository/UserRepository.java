package com.stu.marketplace.identity.repository;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.stu.marketplace.identity.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByStudentCode(String studentCode);

    Optional<User> findByHandle(String handle);

    boolean existsByHandle(String handle);

    Optional<User> findByEmailOrStudentCode(String email, String studentCode);

    /** Ghi lần hoạt động mà không đụng updated_at của hồ sơ. */
    @Modifying
    @Query("update User u set u.lastActiveAt = :at where u.id = :id")
    int touchLastActive(@Param("id") Long id, @Param("at") LocalDateTime at);

    /** Khoá tạm đã quá hạn; khoá vĩnh viễn và khoá không thời hạn có locked_until null nên không khớp. */
    @Query("select u from User u where u.accountStatus = com.stu.marketplace.identity.entity.AccountStatus.LOCKED and u.lockedUntil <= :now")
    List<User> findExpiredTemporaryLocks(@Param("now") LocalDateTime now);

    /** Bị khoá vĩnh viễn từ trước thời điểm này. */
    @Query("select u from User u where u.accountStatus = com.stu.marketplace.identity.entity.AccountStatus.LOCKED and u.permanentlyLockedAt < :before order by u.permanentlyLockedAt")
    List<User> findDueForCleanup(@Param("before") LocalDateTime before);

    /** Đang bị khoá nhưng còn có thể được mở lại: tin ẩn của họ không được dọn. */
    @Query("select u.id from User u where u.accountStatus = com.stu.marketplace.identity.entity.AccountStatus.LOCKED and u.permanentlyLockedAt is null")
    List<Long> findTemporarilyLockedIds();

    /** Kiểm lại và khoá dòng ngay trước khi xoá: vừa được mở khoá thì không còn khớp. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id and u.accountStatus = com.stu.marketplace.identity.entity.AccountStatus.LOCKED and u.permanentlyLockedAt < :before")
    Optional<User> lockForCleanup(@Param("id") Long id, @Param("before") LocalDateTime before);
}
