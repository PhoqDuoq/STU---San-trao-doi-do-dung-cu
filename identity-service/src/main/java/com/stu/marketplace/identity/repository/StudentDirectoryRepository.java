package com.stu.marketplace.identity.repository;

import com.stu.marketplace.identity.entity.StudentDirectoryEntry;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentDirectoryRepository extends JpaRepository<StudentDirectoryEntry, String> {
}
