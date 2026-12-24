package com.stu.marketplace.interaction.repository;

import com.stu.marketplace.interaction.entity.UserSearch;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserSearchRepository extends JpaRepository<UserSearch, Long> {

    Optional<UserSearch> findByUserIdAndKindAndQuery(Long userId, String kind, String query);

    List<UserSearch> findByUserIdAndKindOrderByCreatedAtDescIdDesc(Long userId, String kind);

    long countByUserIdAndKind(Long userId, String kind);

    Optional<UserSearch> findByIdAndUserId(Long id, Long userId);
}
