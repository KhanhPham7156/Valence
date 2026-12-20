package com.khanhpham.financetracker.controller;

import com.khanhpham.financetracker.dto.request.CreateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.request.ReconcileBalanceRequest;
import com.khanhpham.financetracker.dto.request.UpdateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.response.BankAccountMappingResponse;
import com.khanhpham.financetracker.dto.response.BankSyncResponse;
import com.khanhpham.financetracker.dto.response.RemoteSepayAccountResponse;
import com.khanhpham.financetracker.service.BankAccountMappingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/bank-mappings")
@RequiredArgsConstructor
public class BankAccountMappingController {

    private final BankAccountMappingService bankAccountMappingService;

    @GetMapping
    public ResponseEntity<List<BankAccountMappingResponse>> getMappings(Authentication authentication) {
        return ResponseEntity.ok(bankAccountMappingService.getMappings(resolveUsername(authentication)));
    }

    @PostMapping
    public ResponseEntity<BankAccountMappingResponse> createMapping(
            Authentication authentication,
            @Valid @RequestBody CreateBankAccountMappingRequest request) {
        BankAccountMappingResponse response = bankAccountMappingService.createMapping(
                resolveUsername(authentication), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<BankAccountMappingResponse> updateMapping(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody UpdateBankAccountMappingRequest request) {
        return ResponseEntity.ok(bankAccountMappingService.updateMapping(
                resolveUsername(authentication), id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMapping(Authentication authentication, @PathVariable Long id) {
        bankAccountMappingService.deleteMapping(resolveUsername(authentication), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/reconcile-balance")
    public ResponseEntity<BankAccountMappingResponse> reconcileBalance(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody(required = false) @Valid ReconcileBalanceRequest request) {
        return ResponseEntity.ok(bankAccountMappingService.reconcileBalance(
                resolveUsername(authentication), id, request));
    }

    @GetMapping("/remote-accounts")
    public ResponseEntity<List<RemoteSepayAccountResponse>> getRemoteAccounts(Authentication authentication) {
        return ResponseEntity.ok(bankAccountMappingService.getRemoteAccounts(resolveUsername(authentication)));
    }

    @PostMapping("/{id}/sync")
    public ResponseEntity<BankSyncResponse> syncMapping(Authentication authentication, @PathVariable Long id) {
        return ResponseEntity.ok(bankAccountMappingService.syncMapping(resolveUsername(authentication), id));
    }

    private String resolveUsername(Authentication authentication) {
        return (authentication != null) ? authentication.getName()
                : SecurityContextHolder.getContext().getAuthentication().getName();
    }
}
