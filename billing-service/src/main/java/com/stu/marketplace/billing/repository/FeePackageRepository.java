package com.stu.marketplace.billing.repository;

import com.stu.marketplace.billing.entity.FeePackage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FeePackageRepository extends JpaRepository<FeePackage, Integer> {

    boolean existsByPackageCode(String packageCode);

    List<FeePackage> findByIsActiveTrue();
}
