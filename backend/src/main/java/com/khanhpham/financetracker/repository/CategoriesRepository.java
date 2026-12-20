package com.khanhpham.financetracker.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.khanhpham.financetracker.model.Categories;
import com.khanhpham.financetracker.model.enums.CategoryType;
import java.util.List;
import java.util.Optional;

@Repository
public interface CategoriesRepository extends JpaRepository<Categories, Long>, JpaSpecificationExecutor<Categories> {
    List<Categories> findByUserIdAndDeletedAtIsNull(Long userId);

    @Query("SELECT c FROM Categories c WHERE c.user.id = :userId AND c.parentCategory IS NULL AND c.deletedAt IS NULL")
    List<Categories> findRootCategoriesByUserId(@Param("userId") Long userId);

    @Query("SELECT c FROM Categories c WHERE c.parentCategory.id = :parentCategoryId AND c.deletedAt IS NULL")
    List<Categories> findSubcategories(@Param("parentCategoryId") Long parentCategoryId);

    List<Categories> findByIsDefaultTrueAndDeletedAtIsNull();

    Optional<Categories> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    Optional<Categories> findByIdAndDeletedAtIsNull(Long id);

    boolean existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(Long userId, CategoryType type, String name);

    boolean existsByUserIdAndParentCategoryIdAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(Long userId, Long parentCategoryId, CategoryType type, String name);

    boolean existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(Long userId, CategoryType type, String name, Long id);

    boolean existsByUserIdAndParentCategoryIdAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(Long userId, Long parentCategoryId, CategoryType type, String name, Long id);

    boolean existsByParentCategoryIdAndDeletedAtIsNull(Long parentCategoryId);

    @Query("SELECT c FROM Categories c WHERE (c.user.id = :userId OR c.isDefault = true) AND c.deletedAt IS NULL AND NOT EXISTS (SELECT 1 FROM UserHiddenCategories h WHERE h.user.id = :userId AND h.category.id = c.id) ORDER BY c.name ASC")
    List<Categories> findAllAccessibleCategories(@Param("userId") Long userId);

    @Query("SELECT c FROM Categories c WHERE (c.user.id = :userId OR c.isDefault = true) AND c.type = :type AND c.deletedAt IS NULL AND NOT EXISTS (SELECT 1 FROM UserHiddenCategories h WHERE h.user.id = :userId AND h.category.id = c.id) ORDER BY c.name ASC")
    List<Categories> findAllAccessibleCategoriesWithType(@Param("userId") Long userId, @Param("type") CategoryType type);

    // Default categories management (Admin)
    List<Categories> findByIsDefaultTrue();

    List<Categories> findByIsDefaultTrueAndType(CategoryType type);

    List<Categories> findByIsDefaultTrueAndTypeAndDeletedAtIsNull(CategoryType type);

    Optional<Categories> findByIdAndIsDefaultTrue(Long id);

    Optional<Categories> findByIdAndIsDefaultTrueAndDeletedAtIsNull(Long id);

    long countByIsDefaultTrueAndDeletedAtIsNull();

    @Query("SELECT c FROM Categories c WHERE c.parentCategory.id = :parentCategoryId")
    List<Categories> findAllSubcategoriesByParentId(@Param("parentCategoryId") Long parentCategoryId);

    boolean existsByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(CategoryType type, String name);

    boolean existsByIsDefaultTrueAndParentCategoryIdAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(Long parentCategoryId, CategoryType type, String name);

    boolean existsByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(CategoryType type, String name, Long id);

    boolean existsByIsDefaultTrueAndParentCategoryIdAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(Long parentCategoryId, CategoryType type, String name, Long id);

    Optional<Categories> findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(CategoryType type, String name);

    Optional<Categories> findByIsDefaultTrueAndParentCategoryIdAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(Long parentCategoryId, CategoryType type, String name);
}
