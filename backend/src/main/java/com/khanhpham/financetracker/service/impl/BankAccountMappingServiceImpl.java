package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.SepayProperties;
import com.khanhpham.financetracker.dto.request.CreateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.request.ReconcileBalanceRequest;
import com.khanhpham.financetracker.dto.request.UpdateBankAccountMappingRequest;
import com.khanhpham.financetracker.dto.response.BankAccountMappingResponse;
import com.khanhpham.financetracker.dto.response.BankSyncResponse;
import com.khanhpham.financetracker.dto.response.RemoteSepayAccountResponse;
import com.khanhpham.financetracker.event.TransactionChangedEvent;
import com.khanhpham.financetracker.exception.AccountNotFoundException;
import com.khanhpham.financetracker.exception.BankAccountMappingAlreadyExistsException;
import com.khanhpham.financetracker.exception.BankAccountMappingNotFoundException;
import com.khanhpham.financetracker.model.Accounts;
import com.khanhpham.financetracker.model.BankAccountMappings;
import com.khanhpham.financetracker.model.Categories;
import com.khanhpham.financetracker.model.Transactions;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.BankProvider;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.AccountsRepository;
import com.khanhpham.financetracker.repository.BankAccountMappingsRepository;
import com.khanhpham.financetracker.repository.CategoriesRepository;
import com.khanhpham.financetracker.repository.TransactionsRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.security.SecurityUserContext;
import com.khanhpham.financetracker.service.AccountsService;
import com.khanhpham.financetracker.service.BankAccountMappingService;
import com.khanhpham.financetracker.service.SepayApiClient;
import com.khanhpham.financetracker.service.SepayApiClient.SepayTransactionItem;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;

@Slf4j
@Service
public class BankAccountMappingServiceImpl implements BankAccountMappingService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter SEPAY_DATE_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final int MAX_MERCHANT_LENGTH = 255;
    private static final int MAX_REFERENCE_CODE_LENGTH = 128;

    private final BankAccountMappingsRepository bankAccountMappingsRepository;
    private final AccountsRepository accountsRepository;
    private final UsersRepository usersRepository;
    private final TransactionsRepository transactionsRepository;
    private final CategoriesRepository categoriesRepository;
    private final AccountsService accountsService;
    private final SepayApiClient sepayApiClient;
    private final SepayProperties sepayProperties;
    private final ApplicationEventPublisher eventPublisher;
    private final TransactionTemplate requiresNewTransactionTemplate;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    @Autowired
    public BankAccountMappingServiceImpl(
            BankAccountMappingsRepository bankAccountMappingsRepository,
            AccountsRepository accountsRepository,
            UsersRepository usersRepository,
            TransactionsRepository transactionsRepository,
            CategoriesRepository categoriesRepository,
            AccountsService accountsService,
            SepayApiClient sepayApiClient,
            SepayProperties sepayProperties,
            ApplicationEventPublisher eventPublisher,
            PlatformTransactionManager transactionManager
    ) {
        this(
                bankAccountMappingsRepository,
                accountsRepository,
                usersRepository,
                transactionsRepository,
                categoriesRepository,
                accountsService,
                sepayApiClient,
                sepayProperties,
                eventPublisher,
                transactionManager,
                Clock.systemUTC()
        );
    }

    BankAccountMappingServiceImpl(
            BankAccountMappingsRepository bankAccountMappingsRepository,
            AccountsRepository accountsRepository,
            UsersRepository usersRepository,
            TransactionsRepository transactionsRepository,
            CategoriesRepository categoriesRepository,
            AccountsService accountsService,
            SepayApiClient sepayApiClient,
            SepayProperties sepayProperties,
            ApplicationEventPublisher eventPublisher,
            PlatformTransactionManager transactionManager,
            Clock clock
    ) {
        this.bankAccountMappingsRepository = bankAccountMappingsRepository;
        this.accountsRepository = accountsRepository;
        this.usersRepository = usersRepository;
        this.transactionsRepository = transactionsRepository;
        this.categoriesRepository = categoriesRepository;
        this.accountsService = accountsService;
        this.sepayApiClient = sepayApiClient;
        this.sepayProperties = sepayProperties;
        this.eventPublisher = eventPublisher;
        this.requiresNewTransactionTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTransactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<BankAccountMappingResponse> getMappings(String username) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);
        return bankAccountMappingsRepository.findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(m -> toResponse(m, m.getAccount()))
                .toList();
    }

    @Override
    @Transactional
    public BankAccountMappingResponse createMapping(String username, CreateBankAccountMappingRequest request) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);
        Accounts account = accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(request.getAccountId(), user.getId())
                .orElseThrow(() -> new AccountNotFoundException("Account not found with id: " + request.getAccountId()));

        BankProvider provider = request.getProvider() != null ? request.getProvider() : BankProvider.SEPAY;
        String accountNumber = request.getAccountNumber().trim();
        String subAccount = trimToNull(request.getSubAccount());
        String normalizedSub = normalizeSubAccount(subAccount);

        if (bankAccountMappingsRepository.existsByAccountIdAndDeletedAtIsNull(account.getId())) {
            throw new BankAccountMappingAlreadyExistsException(
                    "An active bank mapping already exists for account id: " + account.getId());
        }
        if (bankAccountMappingsRepository.existsActiveByProviderAndAccountNumberAndSubAccount(
                provider, accountNumber, normalizedSub)) {
            throw new BankAccountMappingAlreadyExistsException(
                    "An active mapping already exists for account number " + maskAccountNumber(accountNumber));
        }

        Users userRef = SecurityUserContext.resolveUserReference(username, user, usersRepository);
        BankAccountMappings mapping = BankAccountMappings.builder()
                .user(userRef)
                .account(account)
                .provider(provider)
                .gateway(trimToNull(request.getGateway()))
                .accountNumber(accountNumber)
                .subAccount(subAccount)
                .autoSyncEnabled(request.getAutoSyncEnabled() != null ? request.getAutoSyncEnabled() : Boolean.TRUE)
                .sepayBankAccountId(trimToNull(request.getSepayBankAccountId()))
                .build();

        try {
            BankAccountMappings saved = bankAccountMappingsRepository.save(mapping);
            return toResponse(saved, account);
        } catch (DataIntegrityViolationException ex) {
            throw new BankAccountMappingAlreadyExistsException(
                    "An active bank mapping already exists for this account or bank account number");
        }
    }

    @Override
    @Transactional
    public BankAccountMappingResponse updateMapping(String username, Long id, UpdateBankAccountMappingRequest request) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);
        BankAccountMappings mapping = bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new BankAccountMappingNotFoundException("Bank account mapping not found with id: " + id));

        boolean identityChanged = false;

        if (request.getAccountNumber() != null) {
            if (!StringUtils.hasText(request.getAccountNumber())) {
                throw new IllegalArgumentException("accountNumber must not be blank");
            }
            mapping.setAccountNumber(request.getAccountNumber().trim());
            identityChanged = true;
        }
        if (request.getSubAccount() != null) {
            mapping.setSubAccount(trimToNull(request.getSubAccount()));
            identityChanged = true;
        }
        if (request.getGateway() != null) {
            mapping.setGateway(trimToNull(request.getGateway()));
        }
        if (request.getAutoSyncEnabled() != null) {
            mapping.setAutoSyncEnabled(request.getAutoSyncEnabled());
        }
        if (request.getSepayBankAccountId() != null) {
            mapping.setSepayBankAccountId(trimToNull(request.getSepayBankAccountId()));
        }

        if (identityChanged) {
            String normalizedSub = normalizeSubAccount(mapping.getSubAccount());
            if (bankAccountMappingsRepository.existsActiveByProviderAndAccountNumberAndSubAccountExcludingId(
                    mapping.getProvider(), mapping.getAccountNumber(), normalizedSub, mapping.getId())) {
                throw new BankAccountMappingAlreadyExistsException(
                        "An active mapping already exists for account number "
                                + maskAccountNumber(mapping.getAccountNumber()));
            }
        }

        try {
            BankAccountMappings updated = bankAccountMappingsRepository.save(mapping);
            return toResponse(updated, updated.getAccount());
        } catch (DataIntegrityViolationException ex) {
            throw new BankAccountMappingAlreadyExistsException(
                    "An active mapping already exists for this bank account number");
        }
    }

    @Override
    @Transactional
    public void deleteMapping(String username, Long id) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);
        BankAccountMappings mapping = bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new BankAccountMappingNotFoundException("Bank account mapping not found with id: " + id));

        mapping.setDeletedAt(LocalDateTime.now(clock.withZone(VIETNAM_ZONE)));
        bankAccountMappingsRepository.save(mapping);
    }

    @Override
    @Transactional
    public BankAccountMappingResponse reconcileBalance(String username, Long id, ReconcileBalanceRequest request) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);
        BankAccountMappings mapping = bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new BankAccountMappingNotFoundException("Bank account mapping not found with id: " + id));

        Accounts account = mapping.getAccount();
        if (account == null || account.getDeletedAt() != null) {
            throw new AccountNotFoundException("Account not found for bank mapping id: " + id);
        }

        BigDecimal targetBalance = (request != null && request.getActualBalance() != null)
                ? request.getActualBalance()
                : mapping.getLastReportedBalance();

        if (targetBalance == null) {
            throw new IllegalArgumentException("No actualBalance provided and no lastReportedBalance available from SePay");
        }

        BigDecimal sumIncome = transactionsRepository.sumAmountByAccountIdAndCategoryType(account.getId(), CategoryType.INCOME);
        BigDecimal sumExpense = transactionsRepository.sumAmountByAccountIdAndCategoryType(account.getId(), CategoryType.EXPENSE);
        if (sumIncome == null) {
            sumIncome = BigDecimal.ZERO;
        }
        if (sumExpense == null) {
            sumExpense = BigDecimal.ZERO;
        }

        BigDecimal newInitialBalance = targetBalance.subtract(sumIncome.subtract(sumExpense));
        account.setInitialBalance(newInitialBalance);
        accountsRepository.save(account);
        accountsService.updateAccountBalance(account.getId());

        Accounts refreshedAccount = accountsRepository.findById(account.getId()).orElse(account);
        return toResponse(mapping, refreshedAccount);
    }

    @Override
    @Transactional(readOnly = true)
    public List<RemoteSepayAccountResponse> getRemoteAccounts(String username) {
        SecurityUserContext.resolveActiveUser(username, usersRepository);
        return sepayApiClient.getBankAccounts();
    }

    @Override
    public BankSyncResponse syncMapping(String username, Long id) {
        Users user = SecurityUserContext.resolveActiveUser(username, usersRepository);
        BankAccountMappings mapping = bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(id, user.getId())
                .orElseThrow(() -> new BankAccountMappingNotFoundException("Bank account mapping not found with id: " + id));

        Accounts account = mapping.getAccount();
        if (account == null || account.getDeletedAt() != null) {
            throw new AccountNotFoundException("Account not found for bank mapping id: " + id);
        }

        if (!StringUtils.hasText(mapping.getSepayBankAccountId())) {
            String resolvedId = resolveSepayBankAccountId(mapping);
            if (StringUtils.hasText(resolvedId)) {
                mapping.setSepayBankAccountId(resolvedId);
                transactionTemplate.executeWithoutResult(status -> bankAccountMappingsRepository.save(mapping));
            }
        }

        List<SepayTransactionItem> fetchedRows = sepayApiClient.fetchTransactions(
                mapping.getLastApiTransactionId(),
                mapping.getSepayBankAccountId()
        );

        int fetchedCount = fetchedRows.size();
        int importedCount = 0;
        int matchedExistingCount = 0;
        int skippedCount = 0;

        BigDecimal latestReportedBalance = mapping.getLastReportedBalance();
        LocalDateTime latestReportedBalanceAt = mapping.getLastReportedBalanceAt();

        String mappedAccountNumber = mapping.getAccountNumber().trim();
        String mappedSubAccount = trimToNull(mapping.getSubAccount());

        for (SepayTransactionItem row : fetchedRows) {
            if (!matchesMappedAccount(row, mappedAccountNumber, mappedSubAccount) || !StringUtils.hasText(row.id())) {
                skippedCount++;
                continue;
            }

            CategoryType categoryType = resolveCategoryType(row.amountIn(), row.amountOut());
            if (categoryType == null) {
                skippedCount++;
                continue;
            }

            BigDecimal amount = categoryType == CategoryType.INCOME ? row.amountIn() : row.amountOut();
            LocalDateTime parsedTxDateTime = parseTransactionDate(row.transactionDate());

            if (parsedTxDateTime != null
                    && row.accumulated() != null
                    && row.accumulated().compareTo(BigDecimal.ZERO) > 0
                    && (latestReportedBalanceAt == null || !parsedTxDateTime.isBefore(latestReportedBalanceAt))) {
                latestReportedBalance = row.accumulated();
                latestReportedBalanceAt = parsedTxDateTime;
            }

            String externalApiId = row.id().trim();
            if (transactionsRepository.existsByAccountIdAndExternalProviderAndExternalApiId(
                    account.getId(), BankProvider.SEPAY, externalApiId)) {
                skippedCount++;
                continue;
            }

            LocalDate txDate = parsedTxDateTime != null
                    ? parsedTxDateTime.toLocalDate()
                    : LocalDate.now(clock.withZone(VIETNAM_ZONE));

            Transactions softMatch = findSoftMatch(
                    account.getId(),
                    txDate,
                    amount,
                    categoryType,
                    row.referenceNumber(),
                    row.transactionContent()
            );

            if (softMatch != null) {
                softMatch.setExternalApiId(externalApiId);
                transactionTemplate.executeWithoutResult(status -> transactionsRepository.saveAndFlush(softMatch));
                matchedExistingCount++;
                continue;
            }

            Categories category = resolveDefaultCategory(categoryType);
            String currencyCode = StringUtils.hasText(account.getCurrencyCode())
                    ? account.getCurrencyCode().trim().toUpperCase(Locale.ROOT)
                    : "VND";

            Transactions newTx = Transactions.builder()
                    .user(mapping.getUser() != null ? mapping.getUser() : account.getUser())
                    .account(account)
                    .category(category)
                    .amount(amount)
                    .currencyCode(currencyCode)
                    .merchant(truncate(trimToNull(row.bankBrandName()), MAX_MERCHANT_LENGTH))
                    .description(trimToNull(row.transactionContent()))
                    .transactionDate(txDate)
                    .externalProvider(BankProvider.SEPAY)
                    .externalApiId(externalApiId)
                    .externalReferenceCode(truncate(trimToNull(row.referenceNumber()), MAX_REFERENCE_CODE_LENGTH))
                    .build();

            try {
                Boolean persisted = requiresNewTransactionTemplate.execute(status -> {
                    transactionsRepository.saveAndFlush(newTx);
                    return Boolean.TRUE;
                });
                if (Boolean.TRUE.equals(persisted)) {
                    importedCount++;
                } else {
                    skippedCount++;
                }
            } catch (DataIntegrityViolationException ex) {
                skippedCount++;
            }
        }

        LocalDateTime syncedAt = LocalDateTime.now(clock.withZone(VIETNAM_ZONE));
        String lastFetchedId = extractLastTransactionId(fetchedRows);
        BigDecimal finalReportedBalance = latestReportedBalance;
        LocalDateTime finalReportedBalanceAt = latestReportedBalanceAt;

        transactionTemplate.executeWithoutResult(status -> {
            mapping.setLastSyncedAt(syncedAt);
            if (StringUtils.hasText(lastFetchedId)) {
                mapping.setLastApiTransactionId(lastFetchedId);
            }
            if (finalReportedBalanceAt != null) {
                mapping.setLastReportedBalance(finalReportedBalance);
                mapping.setLastReportedBalanceAt(finalReportedBalanceAt);
            }
            bankAccountMappingsRepository.save(mapping);
        });

        if (importedCount > 0) {
            eventPublisher.publishEvent(new TransactionChangedEvent(account.getId()));
        }

        Accounts refreshedAccount = accountsRepository.findById(account.getId()).orElse(account);
        BigDecimal currentBalance = refreshedAccount.getCurrentBalance();
        BigDecimal discrepancy = computeDiscrepancy(mapping.getLastReportedBalance(), currentBalance);

        log.info("Completed manual SePay sync mappingId={} accountId={} ({}) fetched={} imported={} matched={} skipped={}",
                mapping.getId(), account.getId(), maskAccountNumber(mappedAccountNumber),
                fetchedCount, importedCount, matchedExistingCount, skippedCount);

        return BankSyncResponse.builder()
                .mappingId(mapping.getId())
                .fetchedCount(fetchedCount)
                .importedCount(importedCount)
                .matchedExistingCount(matchedExistingCount)
                .skippedCount(skippedCount)
                .lastApiTransactionId(mapping.getLastApiTransactionId())
                .lastSyncedAt(mapping.getLastSyncedAt())
                .currentBalance(currentBalance)
                .lastReportedBalance(mapping.getLastReportedBalance())
                .balanceDiscrepancy(discrepancy)
                .build();
    }

    private String resolveSepayBankAccountId(BankAccountMappings mapping) {
        List<RemoteSepayAccountResponse> remoteAccounts = sepayApiClient.getBankAccounts();
        if (remoteAccounts == null || remoteAccounts.isEmpty()) {
            return null;
        }
        String targetAccNum = mapping.getAccountNumber().trim();
        List<RemoteSepayAccountResponse> numMatched = remoteAccounts.stream()
                .filter(r -> StringUtils.hasText(r.getAccountNumber())
                        && r.getAccountNumber().trim().equals(targetAccNum))
                .toList();
        if (numMatched.isEmpty()) {
            return null;
        }
        if (numMatched.size() > 1 && StringUtils.hasText(mapping.getGateway())) {
            String targetGateway = mapping.getGateway().trim();
            return numMatched.stream()
                    .filter(r -> StringUtils.hasText(r.getBankBrandName())
                            && r.getBankBrandName().trim().equalsIgnoreCase(targetGateway))
                    .map(RemoteSepayAccountResponse::getSepayBankAccountId)
                    .filter(StringUtils::hasText)
                    .findFirst()
                    .orElse(null);
        }
        return trimToNull(numMatched.get(0).getSepayBankAccountId());
    }

    private boolean matchesMappedAccount(SepayTransactionItem row, String mappedAccountNumber, String mappedSubAccount) {
        if (!StringUtils.hasText(row.accountNumber()) || !row.accountNumber().trim().equals(mappedAccountNumber)) {
            return false;
        }
        if (StringUtils.hasText(mappedSubAccount)) {
            String rowVa = StringUtils.hasText(row.va()) ? row.va().trim() : trimToNull(row.subAccount());
            return rowVa != null && rowVa.equalsIgnoreCase(mappedSubAccount);
        }
        return true;
    }

    private CategoryType resolveCategoryType(BigDecimal amountIn, BigDecimal amountOut) {
        boolean hasIn = amountIn != null && amountIn.compareTo(BigDecimal.ZERO) > 0;
        boolean hasOut = amountOut != null && amountOut.compareTo(BigDecimal.ZERO) > 0;
        if (hasIn == hasOut) {
            return null;
        }
        return hasIn ? CategoryType.INCOME : CategoryType.EXPENSE;
    }

    private Transactions findSoftMatch(
            Long accountId,
            LocalDate txDate,
            BigDecimal amount,
            CategoryType categoryType,
            String rawRowRef,
            String rawRowDesc
    ) {
        List<Transactions> candidates = transactionsRepository.findSoftMatchCandidates(
                accountId, BankProvider.SEPAY, txDate, amount, categoryType);
        if (candidates == null || candidates.isEmpty()) {
            return null;
        }

        String rowRef = trimToNull(rawRowRef);
        String rowDesc = trimToNull(rawRowDesc);

        for (Transactions candidate : candidates) {
            String candRef = trimToNull(candidate.getExternalReferenceCode());
            if (candRef != null && rowRef != null) {
                if (candRef.equalsIgnoreCase(rowRef)) {
                    return candidate;
                }
            } else {
                String candDesc = trimToNull(candidate.getDescription());
                if (candDesc != null && rowDesc != null && candDesc.equalsIgnoreCase(rowDesc)) {
                    return candidate;
                }
            }
        }
        return null;
    }

    private Categories resolveDefaultCategory(CategoryType categoryType) {
        String preferredName = categoryType == CategoryType.INCOME ? "Other Income" : "Other Expense";
        return categoriesRepository
                .findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                        categoryType, preferredName)
                .or(() -> categoriesRepository.findByIsDefaultTrueAndTypeAndDeletedAtIsNull(categoryType)
                        .stream()
                        .findFirst())
                .orElseThrow(() -> new IllegalStateException("Default category not found for type: " + categoryType));
    }

    private String extractLastTransactionId(List<SepayTransactionItem> fetchedRows) {
        for (int i = fetchedRows.size() - 1; i >= 0; i--) {
            String id = trimToNull(fetchedRows.get(i).id());
            if (id != null) {
                return id;
            }
        }
        return null;
    }

    private LocalDateTime parseTransactionDate(String rawDate) {
        if (!StringUtils.hasText(rawDate)) {
            return null;
        }
        try {
            return LocalDateTime.parse(rawDate.trim(), SEPAY_DATE_FORMAT);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private BankAccountMappingResponse toResponse(BankAccountMappings mapping, Accounts account) {
        BigDecimal currentBalance = account != null ? account.getCurrentBalance() : null;
        return BankAccountMappingResponse.builder()
                .id(mapping.getId())
                .userId(mapping.getUser() != null ? mapping.getUser().getId() : null)
                .accountId(account != null ? account.getId() : null)
                .accountName(account != null ? account.getName() : null)
                .accountCurrencyCode(account != null ? account.getCurrencyCode() : null)
                .accountCurrentBalance(currentBalance)
                .provider(mapping.getProvider())
                .gateway(mapping.getGateway())
                .accountNumber(mapping.getAccountNumber())
                .subAccount(mapping.getSubAccount())
                .autoSyncEnabled(mapping.getAutoSyncEnabled())
                .sepayBankAccountId(mapping.getSepayBankAccountId())
                .lastSyncedAt(mapping.getLastSyncedAt())
                .lastApiTransactionId(mapping.getLastApiTransactionId())
                .lastReportedBalance(mapping.getLastReportedBalance())
                .lastReportedBalanceAt(mapping.getLastReportedBalanceAt())
                .balanceDiscrepancy(computeDiscrepancy(mapping.getLastReportedBalance(), currentBalance))
                .apiSyncConfigured(StringUtils.hasText(sepayProperties.getApiToken()))
                .createdAt(mapping.getCreatedAt())
                .updatedAt(mapping.getUpdatedAt())
                .build();
    }

    private BigDecimal computeDiscrepancy(BigDecimal lastReportedBalance, BigDecimal currentBalance) {
        if (lastReportedBalance == null || currentBalance == null) {
            return null;
        }
        return lastReportedBalance.subtract(currentBalance);
    }

    private String normalizeSubAccount(String subAccount) {
        return subAccount != null ? subAccount.toLowerCase(Locale.ROOT) : "";
    }

    private String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }

    private String maskAccountNumber(String accountNumber) {
        if (!StringUtils.hasText(accountNumber)) {
            return "****";
        }
        String trimmed = accountNumber.trim();
        if (trimmed.length() <= 4) {
            return "****" + trimmed;
        }
        return "****" + trimmed.substring(trimmed.length() - 4);
    }
}
