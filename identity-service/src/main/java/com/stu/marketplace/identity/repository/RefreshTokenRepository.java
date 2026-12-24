package com.stu.marketplace.identity.repository;

import com.stu.marketplace.identity.entity.RefreshToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

    Optional<RefreshToken> findByTokenHash(String tokenHash);

    Optional<RefreshToken> findByTokenHashAndRevokedAtIsNull(String tokenHash);

    @Modifying
    @Query("UPDATE RefreshToken r SET r.revokedAt = CURRENT_TIMESTAMP WHERE r.user.id = :userId AND r.revokedAt IS NULL")
    void revokeAllUserTokens(Long userId);

    /** Token còn sống của user, mới nhất trước. Refresh xoay vòng nên mỗi phiên chỉ còn một token sống. */
    @Query("SELECT r FROM RefreshToken r WHERE r.user.id = :userId AND r.revokedAt IS NULL AND r.expiresAt > :now ORDER BY r.createdAt DESC, r.id DESC")
    List<RefreshToken> findLiveTokens(@Param("userId") Long userId, @Param("now") LocalDateTime now);

    @Modifying
    @Query("UPDATE RefreshToken r SET r.revokedAt = CURRENT_TIMESTAMP WHERE r.user.id = :userId AND r.sessionId = :sessionId AND r.revokedAt IS NULL")
    int revokeSession(@Param("userId") Long userId, @Param("sessionId") String sessionId);

    @Modifying
    @Query("UPDATE RefreshToken r SET r.revokedAt = CURRENT_TIMESTAMP WHERE r.user.id = :userId AND r.revokedAt IS NULL AND (r.sessionId IS NULL OR r.sessionId <> :keepSessionId)")
    int revokeOtherSessions(@Param("userId") Long userId, @Param("keepSessionId") String keepSessionId);

    @Modifying
    @Query("delete from RefreshToken x where x.user.id = :userId")
    void deleteAllOfUser(@Param("userId") Long userId);
}
