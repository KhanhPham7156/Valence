package com.khanhpham.financetracker.repository;

import com.khanhpham.financetracker.model.UserHiddenCategories;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UserHiddenCategoriesRepository extends JpaRepository<UserHiddenCategories, Long> {
    boolean existsByUserIdAndCategoryId(Long userId, Long categoryId);
}
