package com.khanhpham.financetracker.dto.request;

import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateBankAccountMappingRequest {

    @Size(max = 60, message = "Gateway must not exceed 60 characters")
    private String gateway;

    @Size(max = 50, message = "Account number must not exceed 50 characters")
    private String accountNumber;

    @Size(max = 50, message = "Sub-account must not exceed 50 characters")
    private String subAccount;

    private Boolean autoSyncEnabled;

    @Size(max = 64, message = "SePay bank account ID must not exceed 64 characters")
    private String sepayBankAccountId;
}
