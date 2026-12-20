package com.khanhpham.financetracker.model;

import com.khanhpham.financetracker.model.enums.BankProvider;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
        name = "bank_account_mappings",
        indexes = {
                @Index(name = "idx_bank_mappings_account_num", columnList = "provider, account_number, deleted_at"),
                @Index(name = "idx_bank_mappings_user_deleted", columnList = "user_id, deleted_at"),
                @Index(name = "idx_bank_mappings_account_id_deleted", columnList = "account_id, deleted_at")
        }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BankAccountMappings {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id", nullable = false)
    private Accounts account;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    private BankProvider provider = BankProvider.SEPAY;

    @Column(length = 60)
    private String gateway;

    @Column(name = "account_number", nullable = false, length = 50)
    private String accountNumber;

    @Column(name = "sub_account", length = 50)
    private String subAccount;

    @Column(name = "auto_sync_enabled", nullable = false)
    @Builder.Default
    private Boolean autoSyncEnabled = true;

    @Column(name = "sepay_bank_account_id", length = 64)
    private String sepayBankAccountId;

    @Column(name = "last_synced_at")
    private LocalDateTime lastSyncedAt;

    @Column(name = "last_api_transaction_id", length = 64)
    private String lastApiTransactionId;

    @Column(name = "last_reported_balance", precision = 18, scale = 2)
    private BigDecimal lastReportedBalance;

    @Column(name = "last_reported_balance_at")
    private LocalDateTime lastReportedBalanceAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;
}
