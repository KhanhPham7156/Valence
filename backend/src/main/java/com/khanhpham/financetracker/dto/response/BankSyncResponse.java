package com.khanhpham.financetracker.dto.response;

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
public class BankSyncResponse {

    private Long mappingId;
    private int fetchedCount;
    private int importedCount;
    private int matchedExistingCount;
    private int skippedCount;
    private String lastApiTransactionId;
    private LocalDateTime lastSyncedAt;
    private BigDecimal currentBalance;
    private BigDecimal lastReportedBalance;
    private BigDecimal balanceDiscrepancy;
}
