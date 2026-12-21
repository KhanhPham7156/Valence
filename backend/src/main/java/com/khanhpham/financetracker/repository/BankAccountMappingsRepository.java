package com.khanhpham.financetracker.repository;

import com.khanhpham.financetracker.model.BankAccountMappings;
import com.khanhpham.financetracker.model.enums.BankProvider;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BankAccountMappingsRepository extends JpaRepository<BankAccountMappings, Long> {

    @EntityGraph(attributePaths = {"account", "user"})
    List<BankAccountMappings> findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(Long userId);

    @EntityGraph(attributePaths = {"account", "user"})
    Optional<BankAccountMappings> findByIdAndUserIdAndDeletedAtIsNull(Long id, Long userId);

    List<BankAccountMappings> findByAccountIdAndDeletedAtIsNull(Long accountId);

    boolean existsByAccountIdAndDeletedAtIsNull(Long accountId);

    boolean existsByAccountIdAndIdNotAndDeletedAtIsNull(Long accountId, Long id);

    @Query("""
            SELECT CASE WHEN COUNT(m) > 0 THEN true ELSE false END
            FROM BankAccountMappings m
            WHERE m.provider = :provider
              AND m.accountNumber = :accountNumber
              AND LOWER(COALESCE(m.subAccount, '')) = LOWER(:normalizedSubAccount)
              AND m.deletedAt IS NULL
              AND m.account.deletedAt IS NULL
            """)
    boolean existsActiveByProviderAndAccountNumberAndSubAccount(
            @Param("provider") BankProvider provider,
            @Param("accountNumber") String accountNumber,
            @Param("normalizedSubAccount") String normalizedSubAccount);

    @Query("""
            SELECT CASE WHEN COUNT(m) > 0 THEN true ELSE false END
            FROM BankAccountMappings m
            WHERE m.provider = :provider
              AND m.accountNumber = :accountNumber
              AND LOWER(COALESCE(m.subAccount, '')) = LOWER(:normalizedSubAccount)
              AND m.id <> :excludeId
              AND m.deletedAt IS NULL
              AND m.account.deletedAt IS NULL
            """)
    boolean existsActiveByProviderAndAccountNumberAndSubAccountExcludingId(
            @Param("provider") BankProvider provider,
            @Param("accountNumber") String accountNumber,
            @Param("normalizedSubAccount") String normalizedSubAccount,
            @Param("excludeId") Long excludeId);

    @EntityGraph(attributePaths = {"account", "user"})
    List<BankAccountMappings> findByProviderAndAccountNumberAndDeletedAtIsNull(
            BankProvider provider,
            String accountNumber);
}
