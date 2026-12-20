package com.khanhpham.financetracker.service;

import com.khanhpham.financetracker.dto.request.CreateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.request.ReconcileBalanceRequest;
import com.khanhpham.financetracker.dto.request.UpdateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.response.BankAccountMappingResponse;
import com.khanhpham.financetracker.dto.response.BankSyncResponse;
import com.khanhpham.financetracker.dto.response.RemoteSepayAccountResponse;

import java.util.List;

public interface BankAccountMappingService {
    List<BankAccountMappingResponse> getMappings(String username);

    BankAccountMappingResponse createMapping(String username, CreateBankAccountMappingRequest request);

    BankAccountMappingResponse updateMapping(String username, Long id, UpdateBankAccountMappingRequest request);

    void deleteMapping(String username, Long id);

    BankAccountMappingResponse reconcileBalance(String username, Long id, ReconcileBalanceRequest request);

    List<RemoteSepayAccountResponse> getRemoteAccounts(String username);

    BankSyncResponse syncMapping(String username, Long id);
}
