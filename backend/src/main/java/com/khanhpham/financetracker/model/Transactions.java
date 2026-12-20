package com.khanhpham.financetracker.model;

import com.khanhpham.financetracker.model.enums.BankProvider;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;
import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.math.BigDecimal;

@Entity
@Table(
        name = "transactions",
        indexes = {
                @Index(name = "idx_transactions_user_deleted_date", columnList = "user_id, deleted_at, transaction_date"),
                @Index(name = "idx_transactions_account_deleted", columnList = "account_id, deleted_at"),
                @Index(name = "idx_transactions_category_deleted", columnList = "category_id, deleted_at")
        },
        uniqueConstraints = {
                @UniqueConstraint(name = "uq_transactions_external_webhook_id", columnNames = {"account_id", "external_provider", "external_webhook_id"}),
                @UniqueConstraint(name = "uq_transactions_external_api_id", columnNames = {"account_id", "external_provider", "external_api_id"})
        }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Transactions {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private Users user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id", nullable = false)
    private Accounts account;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    private Categories category;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "receipt_id")
    private Receipts receipt;

    @Column(nullable = false, precision = 18, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency_code", nullable = false, length = 3)
    @Builder.Default
    private String currencyCode = "VND";

    @Column(length = 255)
    private String merchant;

    @Column(length = 255)
    private String location;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "transaction_date", nullable = false)
    private LocalDate transactionDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "external_provider", length = 30)
    private BankProvider externalProvider;

    @Column(name = "external_webhook_id", length = 64)
    private String externalWebhookId;

    @Column(name = "external_api_id", length = 64)
    private String externalApiId;

    @Column(name = "external_reference_code", length = 128)
    private String externalReferenceCode;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;
}
