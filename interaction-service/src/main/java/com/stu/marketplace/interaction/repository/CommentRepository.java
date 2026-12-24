package com.stu.marketplace.interaction.repository;

import com.stu.marketplace.interaction.entity.Comment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CommentRepository extends JpaRepository<Comment, Long> {

    Page<Comment> findByListingIdAndParentIsNullOrderByCreatedAtDesc(Long listingId, Pageable pageable);

    long countByListingId(Long listingId);
}
