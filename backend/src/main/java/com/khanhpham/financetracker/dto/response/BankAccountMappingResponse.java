package com.khanhpham.financetracker.dto.response;

import com.khanhpham.financetracker.model.enums.BankProvider;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BankAccountMappingResponse {

    private Long id;
    private Long userId;
    private Long accountId;
    private String accountName;
    private String accountCurrencyCode;
    private BigDecimal accountCurrentBalance;
    private BankProvider provider;
    private String gateway;
    private String accountNumber;
    private String subAccount;
    private Boolean autoSyncEnabled;
    private String sepayBankAccountId;
    private LocalDateTime lastSyncedAt;
    private String lastApiTransactionId;
    private BigDecimal lastReportedBalance;
    private LocalDateTime lastReportedBalanceAt;
    private BigDecimal balanceDiscrepancy;
    private boolean apiSyncConfigured;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
