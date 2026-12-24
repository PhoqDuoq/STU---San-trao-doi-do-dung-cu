package com.stu.marketplace.moderation.repository;

import com.stu.marketplace.moderation.entity.ForbiddenKeyword;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ForbiddenKeywordRepository extends JpaRepository<ForbiddenKeyword, Integer> {

    boolean existsByKeywordIgnoreCase(String keyword);

    List<ForbiddenKeyword> findByIsActiveTrue();
}
