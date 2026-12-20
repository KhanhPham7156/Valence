package com.khanhpham.financetracker.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.khanhpham.financetracker.model.enums.BankProvider;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.model.Transactions;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TransactionsRepository extends JpaRepository<Transactions, Long>, JpaSpecificationExecutor<Transactions> {
    List<Transactions> findByUserIdAndDeletedAtIsNull(Long userId);

    @Query("SELECT t FROM Transactions t WHERE t.user.id = :userId AND t.transactionDate BETWEEN :start AND :end AND t.deletedAt IS NULL")
    List<Transactions> findTransactionsInPeriod(@Param("userId") Long userId, @Param("start") LocalDate start, @Param("end") LocalDate end);

    List<Transactions> findByAccountIdAndDeletedAtIsNull(Long accountId);

    List<Transactions> findByCategoryIdAndDeletedAtIsNull(Long categoryId);

    List<Transactions> findByReceiptIdAndDeletedAtIsNull(Long receiptId);

    @EntityGraph(attributePaths = {"user", "account", "category", "receipt"})
    Page<Transactions> findAll(Specification<Transactions> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"user", "account", "category", "receipt"})
    Optional<Transactions> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transactions t WHERE t.account.id = :accountId AND t.category.type = :categoryType AND t.deletedAt IS NULL")
    BigDecimal sumAmountByAccountIdAndCategoryType(@Param("accountId") Long accountId, @Param("categoryType") CategoryType categoryType);

    boolean existsByAccountIdAndExternalProviderAndExternalWebhookId(
            Long accountId,
            BankProvider externalProvider,
            String externalWebhookId);

    boolean existsByAccountIdAndExternalProviderAndExternalApiId(
            Long accountId,
            BankProvider externalProvider,
            String externalApiId);

    @Query("""
            SELECT t FROM Transactions t
            JOIN FETCH t.category c
            WHERE t.account.id = :accountId
              AND t.externalProvider = :provider
              AND t.externalWebhookId IS NOT NULL
              AND t.externalApiId IS NULL
              AND t.deletedAt IS NULL
              AND t.transactionDate = :transactionDate
              AND t.amount = :amount
              AND c.type = :categoryType
            ORDER BY t.id ASC
            """)
    List<Transactions> findSoftMatchCandidates(
            @Param("accountId") Long accountId,
            @Param("provider") BankProvider provider,
            @Param("transactionDate") LocalDate transactionDate,
            @Param("amount") BigDecimal amount,
            @Param("categoryType") CategoryType categoryType);

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transactions t WHERE t.user.id = :userId AND (:categoryId IS NULL OR t.category.id = :categoryId) AND t.category.type = :categoryType AND t.transactionDate BETWEEN :startDate AND :endDate AND t.deletedAt IS NULL")
    BigDecimal sumAmountByUserAndOptionalCategoryAndDateBetween(
            @Param("userId") Long userId,
            @Param("categoryId") Long categoryId,
            @Param("categoryType") CategoryType categoryType,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    long countByUserIdAndTransactionDateBetweenAndDeletedAtIsNull(Long userId, LocalDate startDate, LocalDate endDate);

    @Query("""
            SELECT t.category.id AS categoryId,
                   t.category.name AS categoryName,
                   t.category.icon AS icon,
                   t.category.color AS color,
                   COALESCE(SUM(t.amount), 0) AS totalAmount,
                   COUNT(t.id) AS transactionCount
            FROM Transactions t
            WHERE t.user.id = :userId
              AND t.category.type = :categoryType
              AND t.transactionDate BETWEEN :startDate AND :endDate
              AND t.deletedAt IS NULL
            GROUP BY t.category.id, t.category.name, t.category.icon, t.category.color
            ORDER BY COALESCE(SUM(t.amount), 0) DESC, t.category.name ASC
            """)
    List<CategoryBreakdownProjection> findCategoryBreakdownByUserAndTypeAndDateBetween(
            @Param("userId") Long userId,
            @Param("categoryType") CategoryType categoryType,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    interface CategoryBreakdownProjection {
        Long getCategoryId();

        String getCategoryName();

        String getIcon();

        String getColor();

        BigDecimal getTotalAmount();

        Long getTransactionCount();
    }

    @Query("""
            SELECT COALESCE(SUM(
                CASE WHEN t.category.type = com.khanhpham.financetracker.model.enums.CategoryType.INCOME
                     THEN t.amount
                     ELSE -t.amount
                END
            ), 0)
            FROM Transactions t
            WHERE t.user.id = :userId
              AND (:accountId IS NULL OR t.account.id = :accountId)
              AND t.transactionDate < :startDate
              AND t.deletedAt IS NULL
              AND t.account.deletedAt IS NULL
            """)
    BigDecimal sumSignedNetAmountByUserAndOptionalAccountBeforeDate(
            @Param("userId") Long userId,
            @Param("accountId") Long accountId,
            @Param("startDate") LocalDate startDate);

    @Query("""
            SELECT t.transactionDate AS transactionDate,
                   COALESCE(SUM(CASE WHEN t.category.type = com.khanhpham.financetracker.model.enums.CategoryType.INCOME THEN t.amount ELSE 0 END), 0) AS totalIncome,
                   COALESCE(SUM(CASE WHEN t.category.type = com.khanhpham.financetracker.model.enums.CategoryType.EXPENSE THEN t.amount ELSE 0 END), 0) AS totalExpense
            FROM Transactions t
            WHERE t.user.id = :userId
              AND (:accountId IS NULL OR t.account.id = :accountId)
              AND t.transactionDate BETWEEN :startDate AND :endDate
              AND t.deletedAt IS NULL
              AND t.account.deletedAt IS NULL
            GROUP BY t.transactionDate
            ORDER BY t.transactionDate ASC
            """)
    List<DailyCashFlowProjection> findDailyCashFlowByUserAndOptionalAccountAndDateBetween(
            @Param("userId") Long userId,
            @Param("accountId") Long accountId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    interface DailyCashFlowProjection {
        LocalDate getTransactionDate();

        BigDecimal getTotalIncome();

        BigDecimal getTotalExpense();
    }
}
