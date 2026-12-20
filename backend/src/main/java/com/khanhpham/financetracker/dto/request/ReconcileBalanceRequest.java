package com.khanhpham.financetracker.dto.request;

import jakarta.validation.constraints.Digits;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReconcileBalanceRequest {

    @Digits(integer = 16, fraction = 2, message = "Actual balance must have at most 16 integer digits and 2 decimal places")
    private BigDecimal actualBalance;
}
