package com.stu.marketplace.identity.repository;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.stu.marketplace.identity.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByStudentCode(String studentCode);

    boolean existsByEmail(String email);

    boolean existsByStudentCode(String studentCode);

    Optional<User> findByEmailOrStudentCode(String email, String studentCode);

    /** Ghi lần hoạt động mà không đụng updated_at của hồ sơ. */
    @Modifying
    @Query("update User u set u.lastActiveAt = :at where u.id = :id")
    int touchLastActive(@Param("id") Long id, @Param("at") java.time.LocalDateTime at);
}
