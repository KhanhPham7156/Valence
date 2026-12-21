package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.dto.request.CreateAccountRequest;
import com.khanhpham.financetracker.dto.request.UpdateAccountRequest;
import com.khanhpham.financetracker.dto.response.AccountResponse;
import com.khanhpham.financetracker.exception.AccountAlreadyExistsException;
import com.khanhpham.financetracker.exception.AccountNotFoundException;
import com.khanhpham.financetracker.exception.UsernameNotFoundException;
import com.khanhpham.financetracker.model.Accounts;
import com.khanhpham.financetracker.model.BankAccountMappings;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.repository.AccountsRepository;
import com.khanhpham.financetracker.repository.BankAccountMappingsRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.security.SecurityUserContext;
import com.khanhpham.financetracker.service.AccountsService;
import com.khanhpham.financetracker.util.AccountMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.TransactionsRepository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AccountsServiceImpl implements AccountsService {

    private final AccountsRepository accountsRepository;
    private final UsersRepository usersRepository;
    private final TransactionsRepository transactionsRepository;
    private final BankAccountMappingsRepository bankAccountMappingsRepository;

    @Override
    @Transactional
    public AccountResponse createAccount(String username, CreateAccountRequest request) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        String accountName = request.getName().trim();
        if (accountsRepository.existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(user.getId(), accountName)) {
            throw new AccountAlreadyExistsException("Account with name '" + accountName + "' already exists");
        }

        String currencyCode = (request.getCurrencyCode() != null && !request.getCurrencyCode().isBlank())
                ? request.getCurrencyCode().trim().toUpperCase()
                : "VND";

        Users userRef = SecurityUserContext.resolveUserReference(username, user, usersRepository);

        Accounts account = Accounts.builder()
                .user(userRef)
                .name(accountName)
                .type(request.getType())
                .currencyCode(currencyCode)
                .initialBalance(request.getInitialBalance())
                .currentBalance(request.getInitialBalance())
                .icon(request.getIcon())
                .color(request.getColor())
                .isActive(true)
                .build();

        Accounts savedAccount = accountsRepository.save(account);

        return AccountMapper.toAccountResponse(savedAccount);
    }

    @Override
    public List<AccountResponse> getAllAccounts(String username) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        List<Accounts> accounts = accountsRepository.findByUserIdAndDeletedAtIsNull(user.getId());
        return accounts.stream()
                .map(AccountMapper::toAccountResponse)
                .toList();
    }

    @Override 
    public AccountResponse getAccountById(String username, Long id){
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        Accounts account = accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new AccountNotFoundException("Account not found with id: " + id));

        return AccountMapper.toAccountResponse(account);
    }

    @Override
    @Transactional
    public AccountResponse updateAccount(String username, Long id, UpdateAccountRequest request) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        Accounts account = accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new AccountNotFoundException("Account not found with id: " + id));

        if (request.getName() != null && !request.getName().isBlank()) {
            String newName = request.getName().trim();
            if (!newName.equalsIgnoreCase(account.getName())) {
                if (accountsRepository.existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(user.getId(), newName)) {
                    throw new AccountAlreadyExistsException("Account with name '" + newName + "' already exists");
                }
                account.setName(newName);
            }
        }

        if (request.getType() != null) {
            account.setType(request.getType());
        }

        if (request.getCurrencyCode() != null && !request.getCurrencyCode().isBlank()) {
            account.setCurrencyCode(request.getCurrencyCode().trim().toUpperCase());
        }

        if (request.getIcon() != null) {
            account.setIcon(request.getIcon());
        }

        if (request.getColor() != null) {
            account.setColor(request.getColor());
        }

        if (request.getIsActive() != null) {
            account.setIsActive(request.getIsActive());
        }

        Accounts updatedAccount = accountsRepository.save(account);
        return AccountMapper.toAccountResponse(updatedAccount);
    }

    @Override
    @Transactional
    public void deleteAccount(String username, Long id) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);

        Accounts account = accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new AccountNotFoundException("Account not found with id: " + id));

        LocalDateTime now = LocalDateTime.now();
        account.setDeletedAt(now);
        account.setIsActive(false);
        accountsRepository.save(account);

        List<BankAccountMappings> activeMappings =
                bankAccountMappingsRepository.findByAccountIdAndDeletedAtIsNull(account.getId());
        if (!activeMappings.isEmpty()) {
            for (BankAccountMappings mapping : activeMappings) {
                mapping.setDeletedAt(now);
            }
            bankAccountMappingsRepository.saveAll(activeMappings);
        }
    }

    @Override
    @Transactional
    public void updateAccountBalance(Long accountId) {
        Accounts account = accountsRepository.findById(accountId).orElse(null);
        if (account == null) {
            return;
        }

        BigDecimal totalIncome = transactionsRepository.sumAmountByAccountIdAndCategoryType(accountId, CategoryType.INCOME);
        BigDecimal totalExpense = transactionsRepository.sumAmountByAccountIdAndCategoryType(accountId, CategoryType.EXPENSE);

        if (totalIncome == null) {
            totalIncome = BigDecimal.ZERO;
        }
        if (totalExpense == null) {
            totalExpense = BigDecimal.ZERO;
        }

        BigDecimal updatedBalance = account.getInitialBalance().add(totalIncome).subtract(totalExpense);
        account.setCurrentBalance(updatedBalance);
        accountsRepository.save(account);
    }
}
