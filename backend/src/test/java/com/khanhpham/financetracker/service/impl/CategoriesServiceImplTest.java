package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.dto.request.CreateCategoryRequest;
import com.khanhpham.financetracker.dto.request.UpdateCategoryRequest;
import com.khanhpham.financetracker.dto.response.CategoryResponse;
import com.khanhpham.financetracker.exception.CategoryAlreadyExistsException;
import com.khanhpham.financetracker.exception.CategoryNotFoundException;
import com.khanhpham.financetracker.exception.CategoryTypeMismatchException;
import com.khanhpham.financetracker.exception.InvalidCategoryHierarchyException;
import com.khanhpham.financetracker.exception.InvalidCategoryOperationException;
import com.khanhpham.financetracker.exception.UsernameNotFoundException;
import com.khanhpham.financetracker.model.Categories;
import com.khanhpham.financetracker.model.UserHiddenCategories;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.CategoriesRepository;
import com.khanhpham.financetracker.repository.UserHiddenCategoriesRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoriesServiceImplTest {

    @Mock
    private CategoriesRepository categoriesRepository;

    @Mock
    private UsersRepository usersRepository;

    @Mock
    private UserHiddenCategoriesRepository userHiddenCategoriesRepository;

    @InjectMocks
    private CategoriesServiceImpl categoriesService;

    private Users user;
    private Users otherUser;
    private Categories rootExpense;
    private Categories defaultExpense;

    @BeforeEach
    void setUp() {
        user = Users.builder().id(1L).username("alice").isActive(true).build();
        otherUser = Users.builder().id(2L).username("bob").isActive(true).build();

        rootExpense = Categories.builder()
                .id(10L)
                .user(user)
                .name("Food")
                .type(CategoryType.EXPENSE)
                .icon("utensils")
                .color("#FF5722")
                .isDefault(false)
                .build();

        defaultExpense = Categories.builder()
                .id(20L)
                .user(null)
                .name("Transport")
                .type(CategoryType.EXPENSE)
                .icon("car")
                .color("#2196F3")
                .isDefault(true)
                .build();
    }

    // ==================== createCategory ====================

    @Test
    void createCategory_rootCategory_savesAndReturnsResponse() {
        CreateCategoryRequest request = CreateCategoryRequest.builder()
                .name("  Entertainment  ")
                .type(CategoryType.EXPENSE)
                .icon("film")
                .color("#9C27B0")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                1L, CategoryType.EXPENSE, "Entertainment")).thenReturn(false);
        when(categoriesRepository.save(any(Categories.class))).thenAnswer(inv -> {
            Categories c = inv.getArgument(0);
            c.setId(100L);
            return c;
        });

        CategoryResponse response = categoriesService.createCategory("alice", request);

        assertThat(response.getId()).isEqualTo(100L);
        assertThat(response.getName()).isEqualTo("Entertainment");
        assertThat(response.getType()).isEqualTo(CategoryType.EXPENSE);
        assertThat(response.getIsDefault()).isFalse();
        assertThat(response.getParentId()).isNull();
    }

    @Test
    void createCategory_subcategoryUnderDefaultParent_succeeds() {
        CreateCategoryRequest request = CreateCategoryRequest.builder()
                .name("Grab")
                .type(CategoryType.EXPENSE)
                .parentCategoryId(20L)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(20L)).thenReturn(Optional.of(defaultExpense));
        when(categoriesRepository.existsByUserIdAndParentCategoryIdAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                1L, 20L, CategoryType.EXPENSE, "Grab")).thenReturn(false);
        when(categoriesRepository.save(any(Categories.class))).thenAnswer(inv -> {
            Categories c = inv.getArgument(0);
            c.setId(101L);
            return c;
        });

        CategoryResponse response = categoriesService.createCategory("alice", request);

        assertThat(response.getId()).isEqualTo(101L);
        assertThat(response.getParentId()).isEqualTo(20L);
        assertThat(response.getName()).isEqualTo("Grab");
    }

    @Test
    void createCategory_whenParentBelongsToOtherUser_throwsCategoryNotFoundException() {
        Categories bobCategory = Categories.builder()
                .id(30L)
                .user(otherUser)
                .name("Bob's Secret")
                .type(CategoryType.EXPENSE)
                .isDefault(false)
                .build();

        CreateCategoryRequest request = CreateCategoryRequest.builder()
                .name("Sub")
                .type(CategoryType.EXPENSE)
                .parentCategoryId(30L)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(30L)).thenReturn(Optional.of(bobCategory));

        assertThatThrownBy(() -> categoriesService.createCategory("alice", request))
                .isInstanceOf(CategoryNotFoundException.class);
        verify(categoriesRepository, never()).save(any());
    }

    @Test
    void createCategory_whenParentTypeMismatch_throwsCategoryTypeMismatchException() {
        CreateCategoryRequest request = CreateCategoryRequest.builder()
                .name("Bonus")
                .type(CategoryType.INCOME)
                .parentCategoryId(10L)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(rootExpense));

        assertThatThrownBy(() -> categoriesService.createCategory("alice", request))
                .isInstanceOf(CategoryTypeMismatchException.class)
                .hasMessageContaining("must match parent category type");
        verify(categoriesRepository, never()).save(any());
    }

    @Test
    void createCategory_whenParentIsAlreadySubcategory_throwsInvalidCategoryHierarchyException() {
        Categories subExpense = Categories.builder()
                .id(11L)
                .user(user)
                .parentCategory(rootExpense)
                .name("Coffee")
                .type(CategoryType.EXPENSE)
                .isDefault(false)
                .build();

        CreateCategoryRequest request = CreateCategoryRequest.builder()
                .name("Espresso")
                .type(CategoryType.EXPENSE)
                .parentCategoryId(11L)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(11L)).thenReturn(Optional.of(subExpense));

        assertThatThrownBy(() -> categoriesService.createCategory("alice", request))
                .isInstanceOf(InvalidCategoryHierarchyException.class)
                .hasMessageContaining("2-level hierarchy");
        verify(categoriesRepository, never()).save(any());
    }

    @Test
    void createCategory_whenDuplicateName_throwsCategoryAlreadyExistsException() {
        CreateCategoryRequest request = CreateCategoryRequest.builder()
                .name("Food")
                .type(CategoryType.EXPENSE)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                1L, CategoryType.EXPENSE, "Food")).thenReturn(true);

        assertThatThrownBy(() -> categoriesService.createCategory("alice", request))
                .isInstanceOf(CategoryAlreadyExistsException.class)
                .hasMessage("Category with name 'Food' already exists");
        verify(categoriesRepository, never()).save(any());
    }

    // ==================== getCategories ====================

    @Test
    void getCategories_flatWithoutTypeFilter_returnsAllAccessible() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findAllAccessibleCategories(1L)).thenReturn(List.of(rootExpense, defaultExpense));

        List<CategoryResponse> result = categoriesService.getCategories("alice", null, false);

        assertThat(result).hasSize(2);
        assertThat(result).extracting(CategoryResponse::getName).containsExactly("Food", "Transport");
    }

    @Test
    void getCategories_withTypeFilterAndTreeTrue_buildsNestedHierarchy() {
        Categories coffee = Categories.builder()
                .id(11L)
                .user(user)
                .parentCategory(rootExpense)
                .name("Coffee")
                .type(CategoryType.EXPENSE)
                .isDefault(false)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findAllAccessibleCategoriesWithType(1L, CategoryType.EXPENSE))
                .thenReturn(List.of(rootExpense, coffee, defaultExpense));

        List<CategoryResponse> tree = categoriesService.getCategories("alice", CategoryType.EXPENSE, true);

        assertThat(tree).hasSize(2);
        CategoryResponse foodNode = tree.get(0);
        assertThat(foodNode.getName()).isEqualTo("Food");
        assertThat(foodNode.getSubcategories()).hasSize(1);
        assertThat(foodNode.getSubcategories().get(0).getName()).isEqualTo("Coffee");

        CategoryResponse transportNode = tree.get(1);
        assertThat(transportNode.getName()).isEqualTo("Transport");
        assertThat(transportNode.getSubcategories()).isNull();
    }

    @Test
    void getCategories_whenUserNotFound_throwsUsernameNotFoundException() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> categoriesService.getCategories("missing", null, false))
                .isInstanceOf(UsernameNotFoundException.class);
        verifyNoInteractions(categoriesRepository);
    }

    // ==================== updateCategory ====================

    @Test
    void updateCategory_whenValid_updatesFieldsAndSaves() {
        UpdateCategoryRequest request = UpdateCategoryRequest.builder()
                .name("  Dining Out  ")
                .icon("pizza")
                .color("#000000")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(rootExpense));
        when(categoriesRepository.existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(
                1L, CategoryType.EXPENSE, "Dining Out", 10L)).thenReturn(false);
        when(categoriesRepository.save(any(Categories.class))).thenAnswer(inv -> inv.getArgument(0));

        CategoryResponse response = categoriesService.updateCategory("alice", 10L, request);

        assertThat(response.getName()).isEqualTo("Dining Out");
        assertThat(response.getIcon()).isEqualTo("pizza");
        assertThat(response.getColor()).isEqualTo("#000000");
        verify(categoriesRepository).save(rootExpense);
    }

    @Test
    void updateCategory_whenDefaultOrNotOwnedCategory_throwsCategoryNotFoundException() {
        UpdateCategoryRequest request = UpdateCategoryRequest.builder().name("Hacked").build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndUserIdAndDeletedAtIsNull(20L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> categoriesService.updateCategory("alice", 20L, request))
                .isInstanceOf(CategoryNotFoundException.class);
        verify(categoriesRepository, never()).save(any());
    }

    @Test
    void updateCategory_whenChangingTypeOfCategoryWithChildren_throwsCategoryTypeMismatchException() {
        UpdateCategoryRequest request = UpdateCategoryRequest.builder().type(CategoryType.INCOME).build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(rootExpense));
        when(categoriesRepository.existsByParentCategoryIdAndDeletedAtIsNull(10L)).thenReturn(true);

        assertThatThrownBy(() -> categoriesService.updateCategory("alice", 10L, request))
                .isInstanceOf(CategoryTypeMismatchException.class)
                .hasMessageContaining("contains subcategories");
        verify(categoriesRepository, never()).save(any());
    }

    @Test
    void updateCategory_whenSelfAsParent_throwsInvalidCategoryHierarchyException() {
        UpdateCategoryRequest request = UpdateCategoryRequest.builder().parentCategoryId(10L).build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(rootExpense));

        assertThatThrownBy(() -> categoriesService.updateCategory("alice", 10L, request))
                .isInstanceOf(InvalidCategoryHierarchyException.class)
                .hasMessage("Category cannot be its own parent");
        verify(categoriesRepository, never()).save(any());
    }

    @Test
    void updateCategory_whenParentWithChildrenConvertedToSubcategory_throwsInvalidCategoryHierarchyException() {
        UpdateCategoryRequest request = UpdateCategoryRequest.builder().parentCategoryId(20L).build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(rootExpense));
        when(categoriesRepository.existsByParentCategoryIdAndDeletedAtIsNull(10L)).thenReturn(true);

        assertThatThrownBy(() -> categoriesService.updateCategory("alice", 10L, request))
                .isInstanceOf(InvalidCategoryHierarchyException.class)
                .hasMessageContaining("cannot be converted into a subcategory");
        verify(categoriesRepository, never()).save(any());
    }

    @Test
    void updateCategory_whenDuplicateName_throwsCategoryAlreadyExistsException() {
        UpdateCategoryRequest request = UpdateCategoryRequest.builder().name("Bills").build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(rootExpense));
        when(categoriesRepository.existsByUserIdAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndIdNotAndDeletedAtIsNull(
                1L, CategoryType.EXPENSE, "Bills", 10L)).thenReturn(true);

        assertThatThrownBy(() -> categoriesService.updateCategory("alice", 10L, request))
                .isInstanceOf(CategoryAlreadyExistsException.class);
        verify(categoriesRepository, never()).save(any());
    }

    // ==================== deleteCategory ====================

    @Test
    void deleteCategory_whenHasSubcategories_cascadesSoftDelete() {
        Categories sub1 = Categories.builder().id(11L).user(user).parentCategory(rootExpense).name("Coffee").build();
        Categories sub2 = Categories.builder().id(12L).user(user).parentCategory(rootExpense).name("Lunch").build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(rootExpense));
        when(categoriesRepository.findSubcategories(10L)).thenReturn(List.of(sub1, sub2));

        categoriesService.deleteCategory("alice", 10L);

        assertThat(rootExpense.getDeletedAt()).isNotNull();
        assertThat(sub1.getDeletedAt()).isEqualTo(rootExpense.getDeletedAt());
        assertThat(sub2.getDeletedAt()).isEqualTo(rootExpense.getDeletedAt());
        verify(categoriesRepository).save(rootExpense);
        verify(categoriesRepository).saveAll(List.of(sub1, sub2));
    }

    @Test
    void deleteCategory_whenNoSubcategories_softDeletesOnlyCategory() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(rootExpense));
        when(categoriesRepository.findSubcategories(10L)).thenReturn(List.of());

        categoriesService.deleteCategory("alice", 10L);

        assertThat(rootExpense.getDeletedAt()).isNotNull();
        verify(categoriesRepository).save(rootExpense);
        verify(categoriesRepository, never()).saveAll(any());
    }

    @Test
    void deleteCategory_whenDefaultCategory_hidesForCurrentUserAndCascadesSafely() {
        Users otherUser = Users.builder().id(2L).username("bob").build();
        Categories defaultSub = Categories.builder()
                .id(21L)
                .parentCategory(defaultExpense)
                .name("Taxi")
                .type(CategoryType.EXPENSE)
                .isDefault(true)
                .build();
        Categories aliceCustomSub = Categories.builder()
                .id(22L)
                .user(user)
                .parentCategory(defaultExpense)
                .name("Grab")
                .type(CategoryType.EXPENSE)
                .isDefault(false)
                .build();
        Categories bobCustomSub = Categories.builder()
                .id(23L)
                .user(otherUser)
                .parentCategory(defaultExpense)
                .name("Bob Uber")
                .type(CategoryType.EXPENSE)
                .isDefault(false)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(20L)).thenReturn(Optional.of(defaultExpense));
        when(userHiddenCategoriesRepository.existsByUserIdAndCategoryId(1L, 20L)).thenReturn(false);
        when(userHiddenCategoriesRepository.existsByUserIdAndCategoryId(1L, 21L)).thenReturn(false);
        when(categoriesRepository.findSubcategories(20L)).thenReturn(List.of(defaultSub, aliceCustomSub, bobCustomSub));

        categoriesService.deleteCategory("alice", 20L);

        assertThat(defaultExpense.getDeletedAt()).isNull();
        assertThat(defaultSub.getDeletedAt()).isNull();
        assertThat(aliceCustomSub.getDeletedAt()).isNotNull();
        assertThat(bobCustomSub.getDeletedAt()).isNull();
        verify(userHiddenCategoriesRepository).save(UserHiddenCategories.builder().user(user).category(defaultExpense).build());
        verify(userHiddenCategoriesRepository).save(UserHiddenCategories.builder().user(user).category(defaultSub).build());
        verify(categoriesRepository).saveAll(List.of(aliceCustomSub));
        verify(categoriesRepository, never()).save(defaultExpense);
    }

    @Test
    void deleteCategory_whenDefaultCategoryAlreadyHidden_throwsCategoryNotFoundException() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(20L)).thenReturn(Optional.of(defaultExpense));
        when(userHiddenCategoriesRepository.existsByUserIdAndCategoryId(1L, 20L)).thenReturn(true);

        assertThatThrownBy(() -> categoriesService.deleteCategory("alice", 20L))
                .isInstanceOf(CategoryNotFoundException.class);
        verify(userHiddenCategoriesRepository, never()).save(any());
    }

    @Test
    void deleteCategory_whenNotFound_throwsCategoryNotFoundException() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> categoriesService.deleteCategory("alice", 999L))
                .isInstanceOf(CategoryNotFoundException.class);
        verify(categoriesRepository, never()).save(any());
    }
}
