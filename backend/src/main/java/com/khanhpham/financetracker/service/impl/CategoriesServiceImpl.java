package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.dto.request.CreateCategoryRequest;
import com.khanhpham.financetracker.dto.request.UpdateCategoryRequest;
import com.khanhpham.financetracker.dto.response.CategoryResponse;
import com.khanhpham.financetracker.exception.*;
import com.khanhpham.financetracker.model.Categories;
import com.khanhpham.financetracker.model.UserHiddenCategories;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.CategoriesRepository;
import com.khanhpham.financetracker.repository.UserHiddenCategoriesRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.security.SecurityUserContext;
import com.khanhpham.financetracker.service.CategoriesService;
import com.khanhpham.financetracker.util.CategoryMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

import static java.util.stream.Collectors.groupingBy;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CategoriesServiceImpl implements CategoriesService {

    private final CategoriesRepository categoriesRepository;
    private final UsersRepository usersRepository;
    private final UserHiddenCategoriesRepository userHiddenCategoriesRepository;

    @Override
    @Transactional
    public CategoryResponse createCategory(String username, CreateCategoryRequest request) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        String categoryName = request.getName().trim();
        Categories parentCategory = null;

        if (request.getParentCategoryId() != null) {
            parentCategory = categoriesRepository.findByIdAndDeletedAtIsNull(request.getParentCategoryId())
                    .orElseThrow(() -> new CategoryNotFoundException("Parent category not found with id: " + request.getParentCategoryId()));

            boolean isUserOwned = parentCategory.getUser() != null && parentCategory.getUser().getId().equals(user.getId());
            boolean isDefault = Boolean.TRUE.equals(parentCategory.getIsDefault());

            if (!isUserOwned && !isDefault) {
                throw new CategoryNotFoundException("Parent category not found with id: " + request.getParentCategoryId());
            }
            if (isDefault && userHiddenCategoriesRepository.existsByUserIdAndCategoryId(user.getId(), parentCategory.getId())) {
                throw new CategoryNotFoundException("Parent category not found with id: " + request.getParentCategoryId());
            }

            if (parentCategory.getType() != request.getType()) {
                throw new CategoryTypeMismatchException(
                        String.format("Subcategory type (%s) must match parent category type (%s)", request.getType(), parentCategory.getType())
                );
            }

            if (parentCategory.getParentCategory() != null) {
                throw new InvalidCategoryHierarchyException("Subcategories cannot have subcategories (maximum 2-level hierarchy allowed)");
            }
        }

        boolean exists = (parentCategory != null)
                ? categoriesRepository.existsByUserIdAndParentCategoryIdAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(user.getId(), parentCategory.getId(), request.getType(), categoryName)
                : categoriesRepository.existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(user.getId(), request.getType(), categoryName);

        if (exists) {
            throw new CategoryAlreadyExistsException("Category with name '" + categoryName + "' already exists");
        }

        Users userRef = SecurityUserContext.resolveUserReference(username, user, usersRepository);

        Categories category = Categories.builder()
                .user(userRef)
                .parentCategory(parentCategory)
                .name(categoryName)
                .type(request.getType())
                .icon(request.getIcon())
                .color(request.getColor())
                .isDefault(false)
                .build();

        Categories savedCategory = categoriesRepository.save(category);
        return CategoryMapper.toCategoryResponse(savedCategory);
    }

    @Override
    @Transactional
    public CategoryResponse updateCategory(String username, Long id, UpdateCategoryRequest request) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        Categories category = categoriesRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new CategoryNotFoundException("Category not found with id: " + id));

        CategoryType targetType = (request.getType() != null) ? request.getType() : category.getType();
        validateCategoryTypeChange(category, request.getType());

        Categories newParent = resolveAndValidateParent(user, category, request.getParentCategoryId(), targetType);
        boolean parentChanged = (request.getParentCategoryId() != null)
                && (category.getParentCategory() == null || !category.getParentCategory().getId().equals(request.getParentCategoryId()));

        String targetName = (request.getName() != null && !request.getName().isBlank())
                ? request.getName().trim()
                : category.getName();

        checkDuplicateCategoryName(user, category, newParent, targetType, targetName, parentChanged);

        updateCategoryFields(category, targetName, targetType, newParent, request);

        Categories updatedCategory = categoriesRepository.save(category);
        return CategoryMapper.toCategoryResponse(updatedCategory);
    }

    private void validateCategoryTypeChange(Categories category, CategoryType newType) {
        if (newType != null && newType != category.getType()) {
            boolean hasChildren = categoriesRepository.existsByParentCategoryIdAndDeletedAtIsNull(category.getId());
            if (hasChildren) {
                throw new CategoryTypeMismatchException("Cannot change type of category that contains subcategories");
            }
        }
    }

    private Categories resolveAndValidateParent(Users user, Categories category, Long parentCategoryId, CategoryType targetType) {
        if (parentCategoryId == null) {
            Categories existingParent = category.getParentCategory();
            if (existingParent != null && targetType != existingParent.getType()) {
                throw new CategoryTypeMismatchException(
                        String.format("Subcategory type (%s) must match parent category type (%s)", targetType, existingParent.getType())
                );
            }
            return existingParent;
        }

        if (parentCategoryId.equals(category.getId())) {
            throw new InvalidCategoryHierarchyException("Category cannot be its own parent");
        }

        boolean hasChildren = categoriesRepository.existsByParentCategoryIdAndDeletedAtIsNull(category.getId());
        if (hasChildren) {
            throw new InvalidCategoryHierarchyException("Category with subcategories cannot be converted into a subcategory");
        }

        Categories newParent = categoriesRepository.findByIdAndDeletedAtIsNull(parentCategoryId)
                .orElseThrow(() -> new CategoryNotFoundException("Parent category not found with id: " + parentCategoryId));

        boolean isUserOwned = newParent.getUser() != null && newParent.getUser().getId().equals(user.getId());
        boolean isDefault = Boolean.TRUE.equals(newParent.getIsDefault());

        if (!isUserOwned && !isDefault) {
            throw new CategoryNotFoundException("Parent category not found with id: " + parentCategoryId);
        }
        if (isDefault && userHiddenCategoriesRepository.existsByUserIdAndCategoryId(user.getId(), newParent.getId())) {
            throw new CategoryNotFoundException("Parent category not found with id: " + parentCategoryId);
        }

        if (newParent.getType() != targetType) {
            throw new CategoryTypeMismatchException(
                    String.format("Subcategory type (%s) must match parent category type (%s)", targetType, newParent.getType())
            );
        }

        if (newParent.getParentCategory() != null) {
            throw new InvalidCategoryHierarchyException("Subcategories cannot have subcategories (maximum 2-level hierarchy allowed)");
        }

        return newParent;
    }

    private void checkDuplicateCategoryName(Users user, Categories category, Categories newParent, CategoryType targetType, String targetName, boolean parentChanged) {
        boolean nameChanged = !targetName.equalsIgnoreCase(category.getName());
        boolean typeChanged = targetType != category.getType();

        if (nameChanged || parentChanged || typeChanged) {
            boolean exists = (newParent != null)
                    ? categoriesRepository.existsByUserIdAndParentCategoryIdAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(
                            user.getId(), newParent.getId(), targetType, targetName, category.getId())
                    : categoriesRepository.existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(
                            user.getId(), targetType, targetName, category.getId());

            if (exists) {
                throw new CategoryAlreadyExistsException("Category with name '" + targetName + "' already exists");
            }
        }
    }

    private void updateCategoryFields(Categories category, String targetName, CategoryType targetType, Categories newParent, UpdateCategoryRequest request) {
        if (request.getName() != null && !request.getName().isBlank()) {
            category.setName(targetName);
        }
        category.setType(targetType);
        category.setParentCategory(newParent);

        if (request.getIcon() != null) {
            category.setIcon(request.getIcon());
        }

        if (request.getColor() != null) {
            category.setColor(request.getColor());
        }
    }

    @Override
    public List<CategoryResponse> getCategories(String username, CategoryType type, Boolean tree) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        List<Categories> categoriesList = (type != null)
                ? categoriesRepository.findAllAccessibleCategoriesWithType(user.getId(), type)
                : categoriesRepository.findAllAccessibleCategories(user.getId());

        if (Boolean.TRUE.equals(tree)) {
            return buildCategoryTree(categoriesList);
        }

        return categoriesList.stream()
                .map(CategoryMapper::toCategoryResponse)
                .toList();
    }

    private List<CategoryResponse> buildCategoryTree(List<Categories> categoriesList) {
        Map<Long, List<Categories>> childrenByParentId = categoriesList.stream()
                .filter(c -> c.getParentCategory() != null)
                .collect(groupingBy(c -> c.getParentCategory().getId()));

        List<Categories> rootCategories = categoriesList.stream()
                .filter(c -> c.getParentCategory() == null)
                .toList();

        return rootCategories.stream()
                .map(root -> mapToTreeResponse(root, childrenByParentId))
                .toList();
    }

    private CategoryResponse mapToTreeResponse(Categories category, Map<Long, List<Categories>> childrenByParentId) {
        List<Categories> children = childrenByParentId.getOrDefault(category.getId(), List.of());
        List<CategoryResponse> subcategoryResponses = children.stream()
                .map(child -> mapToTreeResponse(child, childrenByParentId))
                .toList();

        return CategoryMapper.toCategoryResponse(category, subcategoryResponses.isEmpty() ? null : subcategoryResponses);
    }

    @Override
    @Transactional
    public void deleteCategory(String username, Long id) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        Categories category = categoriesRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new CategoryNotFoundException("Category not found with id: " + id));

        boolean isUserOwned = category.getUser() != null && category.getUser().getId().equals(user.getId());
        boolean isDefault = Boolean.TRUE.equals(category.getIsDefault());

        if (!isUserOwned && !isDefault) {
            throw new CategoryNotFoundException("Category not found with id: " + id);
        }

        java.time.LocalDateTime now = java.time.LocalDateTime.now();

        if (isDefault) {
            if (userHiddenCategoriesRepository.existsByUserIdAndCategoryId(user.getId(), category.getId())) {
                throw new CategoryNotFoundException("Category not found with id: " + id);
            }

            Users userRef = SecurityUserContext.resolveUserReference(username, user, usersRepository);
            userHiddenCategoriesRepository.save(UserHiddenCategories.builder()
                    .user(userRef)
                    .category(category)
                    .build());

            List<Categories> subcategories = categoriesRepository.findSubcategories(id);
            List<Categories> userSubcategoriesToDelete = new java.util.ArrayList<>();
            for (Categories subcategory : subcategories) {
                if (Boolean.TRUE.equals(subcategory.getIsDefault())) {
                    if (!userHiddenCategoriesRepository.existsByUserIdAndCategoryId(user.getId(), subcategory.getId())) {
                        userHiddenCategoriesRepository.save(UserHiddenCategories.builder()
                                .user(userRef)
                                .category(subcategory)
                                .build());
                    }
                } else if (subcategory.getUser() != null && subcategory.getUser().getId().equals(user.getId())) {
                    subcategory.setDeletedAt(now);
                    userSubcategoriesToDelete.add(subcategory);
                }
            }
            if (!userSubcategoriesToDelete.isEmpty()) {
                categoriesRepository.saveAll(userSubcategoriesToDelete);
            }
            return;
        }

        category.setDeletedAt(now);
        categoriesRepository.save(category);

        List<Categories> subcategories = categoriesRepository.findSubcategories(id);
        if (!subcategories.isEmpty()) {
            for (Categories subcategory : subcategories) {
                subcategory.setDeletedAt(now);
            }
            categoriesRepository.saveAll(subcategories);
        }
    }
}
