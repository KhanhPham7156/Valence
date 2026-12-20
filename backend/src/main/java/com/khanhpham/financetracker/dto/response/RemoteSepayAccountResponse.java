package com.khanhpham.financetracker.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RemoteSepayAccountResponse {

    private String sepayBankAccountId;
    private String bankBrandName;
    private String accountNumber;
    private String accountHolderName;
    private BigDecimal accumulated;
    private Boolean active;
}
