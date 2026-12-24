package com.stu.marketplace.identity.repository;

import com.stu.marketplace.identity.entity.EmailOtp;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface EmailOtpRepository extends JpaRepository<EmailOtp, Long> {

    Optional<EmailOtp> findByEmailAndPurpose(String email, EmailOtp.Purpose purpose);

    /** Trừ một lượt nhập; 0 dòng = không có mã, hết hạn hoặc hết lượt. Một câu UPDATE nên gửi song song cũng không vượt giới hạn. */
    @Modifying
    @Query("update EmailOtp o set o.attempts = o.attempts + 1 where o.email = :email and o.purpose = :purpose "
            + "and o.attempts < :max and o.expiresAt > :now")
    int useAttempt(@Param("email") String email, @Param("purpose") EmailOtp.Purpose purpose,
                   @Param("max") int max, @Param("now") LocalDateTime now);

    /** Đúng mã thì xoá luôn: chỉ một yêu cầu nhận được 1, nên mã chỉ dùng được một lần. */
    @Modifying
    @Query("delete from EmailOtp o where o.email = :email and o.purpose = :purpose and o.codeHash = :codeHash")
    int deleteMatching(@Param("email") String email, @Param("purpose") EmailOtp.Purpose purpose,
                       @Param("codeHash") String codeHash);
}
