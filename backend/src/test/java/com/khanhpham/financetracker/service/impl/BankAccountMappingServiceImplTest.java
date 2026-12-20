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
import com.khanhpham.financetracker.model.enums.AccountType;
import com.khanhpham.financetracker.model.enums.BankProvider;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.AccountsRepository;
import com.khanhpham.financetracker.repository.BankAccountMappingsRepository;
import com.khanhpham.financetracker.repository.CategoriesRepository;
import com.khanhpham.financetracker.repository.TransactionsRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.service.AccountsService;
import com.khanhpham.financetracker.service.SepayApiClient;
import com.khanhpham.financetracker.service.SepayApiClient.SepayTransactionItem;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BankAccountMappingServiceImplTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-20T05:00:00Z");

    @Mock
    private BankAccountMappingsRepository bankAccountMappingsRepository;
    @Mock
    private AccountsRepository accountsRepository;
    @Mock
    private UsersRepository usersRepository;
    @Mock
    private TransactionsRepository transactionsRepository;
    @Mock
    private CategoriesRepository categoriesRepository;
    @Mock
    private AccountsService accountsService;
    @Mock
    private SepayApiClient sepayApiClient;
    @Mock
    private ApplicationEventPublisher eventPublisher;
    @Mock
    private PlatformTransactionManager transactionManager;

    private SepayProperties sepayProperties;
    private BankAccountMappingServiceImpl service;

    private Users user;
    private Accounts account;
    private BankAccountMappings mapping;
    private Categories otherIncome;
    private Categories otherExpense;

    @BeforeEach
    void setUp() {
        sepayProperties = new SepayProperties();
        sepayProperties.setEnabled(true);
        sepayProperties.setApiToken("sepay-api-token");

        Clock fixedClock = Clock.fixed(FIXED_NOW, ZoneOffset.UTC);
        service = new BankAccountMappingServiceImpl(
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
                fixedClock
        );

        user = Users.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .isActive(true)
                .build();

        account = Accounts.builder()
                .id(10L)
                .user(user)
                .name("Vietcombank")
                .type(AccountType.BANK)
                .currencyCode("VND")
                .initialBalance(new BigDecimal("1000000.00"))
                .currentBalance(new BigDecimal("1500000.00"))
                .isActive(true)
                .build();

        mapping = BankAccountMappings.builder()
                .id(100L)
                .user(user)
                .account(account)
                .provider(BankProvider.SEPAY)
                .gateway("Vietcombank")
                .accountNumber("1017588888")
                .subAccount(null)
                .autoSyncEnabled(true)
                .lastReportedBalance(new BigDecimal("1600000.00"))
                .lastReportedBalanceAt(LocalDateTime.of(2026, 12, 20, 10, 0, 0))
                .build();

        otherIncome = Categories.builder()
                .id(1L)
                .name("Other Income")
                .type(CategoryType.INCOME)
                .isDefault(true)
                .build();

        otherExpense = Categories.builder()
                .id(2L)
                .name("Other Expense")
                .type(CategoryType.EXPENSE)
                .isDefault(true)
                .build();
    }

    // ==================== getMappings ====================

    @Test
    void getMappings_returnsUserMappingsWithDiscrepancyAndApiSyncFlag() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByUserIdAndDeletedAtIsNullOrderByCreatedAtDesc(1L))
                .thenReturn(List.of(mapping));

        List<BankAccountMappingResponse> responses = service.getMappings("alice");

        assertThat(responses).hasSize(1);
        BankAccountMappingResponse resp = responses.get(0);
        assertThat(resp.getId()).isEqualTo(100L);
        assertThat(resp.getAccountId()).isEqualTo(10L);
        assertThat(resp.getAccountName()).isEqualTo("Vietcombank");
        assertThat(resp.getBalanceDiscrepancy()).isEqualByComparingTo("100000.00");
        assertThat(resp.isApiSyncConfigured()).isTrue();
    }

    // ==================== createMapping ====================

    @Test
    void createMapping_whenValid_savesAndReturnsResponse() {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountId(10L)
                .gateway("  Vietcombank  ")
                .accountNumber("  1017588888  ")
                .subAccount("   ")
                .sepayBankAccountId(" ba-1 ")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(account));
        when(bankAccountMappingsRepository.existsByAccountIdAndDeletedAtIsNull(10L)).thenReturn(false);
        when(bankAccountMappingsRepository.existsActiveByProviderAndAccountNumberAndSubAccount(
                BankProvider.SEPAY, "1017588888", "")).thenReturn(false);
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> {
            BankAccountMappings m = inv.getArgument(0);
            m.setId(200L);
            return m;
        });

        BankAccountMappingResponse response = service.createMapping("alice", request);

        assertThat(response.getId()).isEqualTo(200L);
        assertThat(response.getProvider()).isEqualTo(BankProvider.SEPAY);
        assertThat(response.getGateway()).isEqualTo("Vietcombank");
        assertThat(response.getAccountNumber()).isEqualTo("1017588888");
        assertThat(response.getSubAccount()).isNull();
        assertThat(response.getAutoSyncEnabled()).isTrue();
        assertThat(response.getSepayBankAccountId()).isEqualTo("ba-1");
    }

    @Test
    void createMapping_whenAccountNotOwnedOrMissing_throwsAccountNotFoundException() {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountId(999L)
                .accountNumber("1017588888")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(999L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.createMapping("alice", request))
                .isInstanceOf(AccountNotFoundException.class);

        verifyNoInteractions(bankAccountMappingsRepository);
    }

    @Test
    void createMapping_whenAccountAlreadyMappedOrDuplicateAccountNumber_throwsConflict() {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountId(10L)
                .accountNumber("1017588888")
                .subAccount("VA01")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(account));
        when(bankAccountMappingsRepository.existsByAccountIdAndDeletedAtIsNull(10L)).thenReturn(true);

        assertThatThrownBy(() -> service.createMapping("alice", request))
                .isInstanceOf(BankAccountMappingAlreadyExistsException.class);

        when(bankAccountMappingsRepository.existsByAccountIdAndDeletedAtIsNull(10L)).thenReturn(false);
        when(bankAccountMappingsRepository.existsActiveByProviderAndAccountNumberAndSubAccount(
                BankProvider.SEPAY, "1017588888", "va01")).thenReturn(true);

        assertThatThrownBy(() -> service.createMapping("alice", request))
                .isInstanceOf(BankAccountMappingAlreadyExistsException.class);
    }

    @Test
    void createMapping_whenDataIntegrityViolation_throwsConflict() {
        CreateBankAccountMappingRequest request = CreateBankAccountMappingRequest.builder()
                .accountId(10L)
                .accountNumber("1017588888")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(account));
        when(bankAccountMappingsRepository.existsByAccountIdAndDeletedAtIsNull(10L)).thenReturn(false);
        when(bankAccountMappingsRepository.existsActiveByProviderAndAccountNumberAndSubAccount(
                BankProvider.SEPAY, "1017588888", "")).thenReturn(false);
        when(bankAccountMappingsRepository.save(any())).thenThrow(new DataIntegrityViolationException("dup"));

        assertThatThrownBy(() -> service.createMapping("alice", request))
                .isInstanceOf(BankAccountMappingAlreadyExistsException.class);
    }

    // ==================== updateMapping ====================

    @Test
    void updateMapping_whenAccountNumberBlank_throwsIllegalArgumentException() {
        UpdateBankAccountMappingRequest request = UpdateBankAccountMappingRequest.builder()
                .accountNumber("   ")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));

        assertThatThrownBy(() -> service.updateMapping("alice", 100L, request))
                .isInstanceOf(IllegalArgumentException.class);

        verify(bankAccountMappingsRepository, never()).save(any());
    }

    @Test
    void updateMapping_whenDuplicateAccountNumberExcludingSelf_throwsConflict() {
        UpdateBankAccountMappingRequest request = UpdateBankAccountMappingRequest.builder()
                .accountNumber("99999999")
                .subAccount("VA2")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));
        when(bankAccountMappingsRepository.existsActiveByProviderAndAccountNumberAndSubAccountExcludingId(
                BankProvider.SEPAY, "99999999", "va2", 100L)).thenReturn(true);

        assertThatThrownBy(() -> service.updateMapping("alice", 100L, request))
                .isInstanceOf(BankAccountMappingAlreadyExistsException.class);
    }

    @Test
    void updateMapping_whenValid_updatesFieldsAndSaves() {
        UpdateBankAccountMappingRequest request = UpdateBankAccountMappingRequest.builder()
                .gateway("MBBank")
                .accountNumber(" 0900112233 ")
                .subAccount("VA009")
                .autoSyncEnabled(false)
                .sepayBankAccountId("ba-99")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));
        when(bankAccountMappingsRepository.existsActiveByProviderAndAccountNumberAndSubAccountExcludingId(
                BankProvider.SEPAY, "0900112233", "va009", 100L)).thenReturn(false);
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        BankAccountMappingResponse response = service.updateMapping("alice", 100L, request);

        assertThat(response.getGateway()).isEqualTo("MBBank");
        assertThat(response.getAccountNumber()).isEqualTo("0900112233");
        assertThat(response.getSubAccount()).isEqualTo("VA009");
        assertThat(response.getAutoSyncEnabled()).isFalse();
        assertThat(response.getSepayBankAccountId()).isEqualTo("ba-99");
    }

    // ==================== deleteMapping ====================

    @Test
    void deleteMapping_setsDeletedAtAndPreservesTransactions() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));

        service.deleteMapping("alice", 100L);

        assertThat(mapping.getDeletedAt()).isNotNull();
        verify(bankAccountMappingsRepository).save(mapping);
        verifyNoInteractions(transactionsRepository);
    }

    @Test
    void deleteMapping_whenNotFound_throwsNotFound() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(404L, 1L))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.deleteMapping("alice", 404L))
                .isInstanceOf(BankAccountMappingNotFoundException.class);
    }

    // ==================== reconcileBalance ====================

    @Test
    void reconcileBalance_whenBodyOmitted_usesLastReportedBalanceAndAdjustsInitialBalance() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.INCOME))
                .thenReturn(new BigDecimal("800000.00"));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.EXPENSE))
                .thenReturn(new BigDecimal("300000.00"));
        when(accountsRepository.save(any(Accounts.class))).thenAnswer(inv -> inv.getArgument(0));
        doAnswer(inv -> {
            account.setCurrentBalance(new BigDecimal("1600000.00"));
            return null;
        }).when(accountsService).updateAccountBalance(10L);

        BankAccountMappingResponse response = service.reconcileBalance("alice", 100L, null);

        // target=1600000, net=800000-300000=500000 => initialBalance=1100000
        assertThat(account.getInitialBalance()).isEqualByComparingTo("1100000.00");
        verify(accountsRepository).save(account);
        verify(accountsService).updateAccountBalance(10L);
        assertThat(response.getAccountCurrentBalance()).isEqualByComparingTo("1600000.00");
        assertThat(response.getBalanceDiscrepancy()).isEqualByComparingTo("0.00");
    }

    @Test
    void reconcileBalance_whenExplicitActualBalanceProvided_prefersActualBalance() {
        ReconcileBalanceRequest request = ReconcileBalanceRequest.builder()
                .actualBalance(new BigDecimal("2500000.00"))
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.INCOME))
                .thenReturn(new BigDecimal("100000.00"));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.EXPENSE))
                .thenReturn(new BigDecimal("250000.00"));
        when(accountsRepository.save(any(Accounts.class))).thenAnswer(inv -> inv.getArgument(0));
        doAnswer(inv -> {
            account.setCurrentBalance(new BigDecimal("2500000.00"));
            return null;
        }).when(accountsService).updateAccountBalance(10L);

        BankAccountMappingResponse response = service.reconcileBalance("alice", 100L, request);

        // target=2500000, net=100000-250000=-150000 => initialBalance=2650000
        assertThat(account.getInitialBalance()).isEqualByComparingTo("2650000.00");
        assertThat(response.getAccountCurrentBalance()).isEqualByComparingTo("2500000.00");
    }

    @Test
    void reconcileBalance_whenNoActualOrReportedBalance_throwsIllegalArgumentException() {
        mapping.setLastReportedBalance(null);

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));

        assertThatThrownBy(() -> service.reconcileBalance("alice", 100L, new ReconcileBalanceRequest()))
                .isInstanceOf(IllegalArgumentException.class);
    }

    // ==================== getRemoteAccounts ====================

    @Test
    void getRemoteAccounts_resolvesUserAndDelegatesToSepayApiClient() {
        List<RemoteSepayAccountResponse> remoteList = List.of(
                RemoteSepayAccountResponse.builder()
                        .sepayBankAccountId("ba-1")
                        .bankBrandName("Vietcombank")
                        .accountNumber("1017588888")
                        .active(true)
                        .build()
        );
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(sepayApiClient.getBankAccounts()).thenReturn(remoteList);

        List<RemoteSepayAccountResponse> result = service.getRemoteAccounts("alice");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getSepayBankAccountId()).isEqualTo("ba-1");
    }

    // ==================== syncMapping ====================

    @Test
    void syncMapping_resolvesBlankSepayBankAccountIdFiltersRowsSoftMatchesAndImportsNew() {
        mapping.setSepayBankAccountId(null);
        mapping.setLastApiTransactionId("tx-old");

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));
        when(sepayApiClient.getBankAccounts()).thenReturn(List.of(
                RemoteSepayAccountResponse.builder()
                        .sepayBankAccountId("ba-resolved")
                        .bankBrandName("Vietcombank")
                        .accountNumber("1017588888")
                        .active(true)
                        .build()
        ));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        // 4 fetched rows:
        // 1. Wrong accountNumber -> skipped
        // 2. Soft-match existing webhook tx by referenceNumber -> matchedExistingCount=1, saveAndFlush
        // 3. Same day/amount, different non-blank referenceCode (must NOT fallback to description!) -> importedCount=1
        // 4. Blank referenceCode, matching description -> matchedExistingCount=2
        SepayTransactionItem wrongAccountRow = new SepayTransactionItem(
                "tx-1", "MBBank", "99999999", "2026-12-20 11:00:00",
                BigDecimal.ZERO, new BigDecimal("50000"), BigDecimal.ZERO,
                "Wrong account", "REF1", null, null, "ba-other", null, null);

        SepayTransactionItem softMatchByRefRow = new SepayTransactionItem(
                "tx-2", "Vietcombank", "1017588888", "2026-12-20 11:05:00",
                BigDecimal.ZERO, new BigDecimal("200000.00"), new BigDecimal("1700000.00"),
                "Changed memo", "FT-MATCH", null, null, "ba-resolved", null, null);

        SepayTransactionItem diffRefSameDescRow = new SepayTransactionItem(
                "tx-3", "Vietcombank", "1017588888", "2026-12-20 11:10:00",
                new BigDecimal("75000.00"), BigDecimal.ZERO, new BigDecimal("1625000.00"),
                "Grab ride", "FT-NEW", null, null, "ba-resolved", null, null);

        SepayTransactionItem blankRefDescMatchRow = new SepayTransactionItem(
                "tx-4", "Vietcombank", "1017588888", "2026-12-20 11:15:00",
                new BigDecimal("30000.00"), BigDecimal.ZERO, new BigDecimal("1595000.00"),
                "  Morning Coffee  ", "", null, null, "ba-resolved", null, null);

        when(sepayApiClient.fetchTransactions("tx-old", "ba-resolved"))
                .thenReturn(List.of(wrongAccountRow, softMatchByRefRow, diffRefSameDescRow, blankRefDescMatchRow));

        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalApiId(eq(10L), eq(BankProvider.SEPAY), any()))
                .thenReturn(false);

        Transactions webhookTxRef = Transactions.builder()
                .id(501L)
                .account(account)
                .category(otherIncome)
                .amount(new BigDecimal("200000.00"))
                .transactionDate(LocalDate.of(2026, 12, 20))
                .externalProvider(BankProvider.SEPAY)
                .externalWebhookId("90001")
                .externalReferenceCode("ft-match")
                .description("Original memo")
                .build();

        Transactions webhookTxDiffRef = Transactions.builder()
                .id(502L)
                .account(account)
                .category(otherExpense)
                .amount(new BigDecimal("75000.00"))
                .transactionDate(LocalDate.of(2026, 12, 20))
                .externalProvider(BankProvider.SEPAY)
                .externalWebhookId("90002")
                .externalReferenceCode("FT-EXISTING-OTHER")
                .description("Grab ride")
                .build();

        Transactions webhookTxBlankRef = Transactions.builder()
                .id(503L)
                .account(account)
                .category(otherExpense)
                .amount(new BigDecimal("30000.00"))
                .transactionDate(LocalDate.of(2026, 12, 20))
                .externalProvider(BankProvider.SEPAY)
                .externalWebhookId("90003")
                .externalReferenceCode(null)
                .description("morning coffee")
                .build();

        when(transactionsRepository.findSoftMatchCandidates(
                10L, BankProvider.SEPAY, LocalDate.of(2026, 12, 20), new BigDecimal("200000.00"), CategoryType.INCOME))
                .thenReturn(List.of(webhookTxRef));
        when(transactionsRepository.findSoftMatchCandidates(
                10L, BankProvider.SEPAY, LocalDate.of(2026, 12, 20), new BigDecimal("75000.00"), CategoryType.EXPENSE))
                .thenReturn(List.of(webhookTxDiffRef));
        when(transactionsRepository.findSoftMatchCandidates(
                10L, BankProvider.SEPAY, LocalDate.of(2026, 12, 20), new BigDecimal("30000.00"), CategoryType.EXPENSE))
                .thenReturn(List.of(webhookTxBlankRef));

        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.EXPENSE, "Other Expense")).thenReturn(Optional.of(otherExpense));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(accountsRepository.findById(10L)).thenReturn(Optional.of(account));

        BankSyncResponse response = service.syncMapping("alice", 100L);

        assertThat(response.getMappingId()).isEqualTo(100L);
        assertThat(response.getFetchedCount()).isEqualTo(4);
        assertThat(response.getImportedCount()).isEqualTo(1);
        assertThat(response.getMatchedExistingCount()).isEqualTo(2);
        assertThat(response.getSkippedCount()).isEqualTo(1);
        assertThat(response.getLastApiTransactionId()).isEqualTo("tx-4");
        assertThat(response.getLastReportedBalance()).isEqualByComparingTo("1595000.00");
    }

    @Test
    void syncMapping_whenNoRowsFetched_doesNotAdvanceCursorOrPublishEvent() {
        mapping.setSepayBankAccountId("ba-1");
        mapping.setLastApiTransactionId("tx-keep");

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));
        when(sepayApiClient.fetchTransactions("tx-keep", "ba-1")).thenReturn(List.of());
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));
        when(accountsRepository.findById(10L)).thenReturn(Optional.of(account));

        BankSyncResponse response = service.syncMapping("alice", 100L);

        assertThat(response.getFetchedCount()).isZero();
        assertThat(response.getImportedCount()).isZero();
        assertThat(response.getLastApiTransactionId()).isEqualTo("tx-keep");
        assertThat(mapping.getLastSyncedAt()).isNotNull();
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void syncMapping_whenTwoIdenticalSameDayTransactions_flushesFirstMatchAndImportsSecond() {
        mapping.setSepayBankAccountId("ba-1");

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));

        SepayTransactionItem item1 = new SepayTransactionItem(
                "tx-a", "Vietcombank", "1017588888", "2026-12-20 08:00:00",
                new BigDecimal("50000.00"), BigDecimal.ZERO, new BigDecimal("1450000.00"),
                "Parking", null, null, null, "ba-1", null, null);
        SepayTransactionItem item2 = new SepayTransactionItem(
                "tx-b", "Vietcombank", "1017588888", "2026-12-20 09:00:00",
                new BigDecimal("50000.00"), BigDecimal.ZERO, new BigDecimal("1400000.00"),
                "Parking", null, null, null, "ba-1", null, null);

        when(sepayApiClient.fetchTransactions(null, "ba-1")).thenReturn(List.of(item1, item2));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalApiId(eq(10L), eq(BankProvider.SEPAY), any()))
                .thenReturn(false);

        Transactions singleWebhookCandidate = Transactions.builder()
                .id(700L)
                .account(account)
                .category(otherExpense)
                .amount(new BigDecimal("50000.00"))
                .transactionDate(LocalDate.of(2026, 12, 20))
                .externalProvider(BankProvider.SEPAY)
                .externalWebhookId("888")
                .description("Parking")
                .build();

        // First call returns candidate (externalApiId == null), second call simulates DB post-flush (empty unmatched list)
        when(transactionsRepository.findSoftMatchCandidates(
                10L, BankProvider.SEPAY, LocalDate.of(2026, 12, 20), new BigDecimal("50000.00"), CategoryType.EXPENSE))
                .thenReturn(List.of(singleWebhookCandidate))
                .thenReturn(List.of());

        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.EXPENSE, "Other Expense")).thenReturn(Optional.of(otherExpense));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));
        when(accountsRepository.findById(10L)).thenReturn(Optional.of(account));

        BankSyncResponse response = service.syncMapping("alice", 100L);

        assertThat(response.getMatchedExistingCount()).isEqualTo(1);
        assertThat(response.getImportedCount()).isEqualTo(1);
        assertThat(singleWebhookCandidate.getExternalApiId()).isEqualTo("tx-a");
        verify(transactionsRepository, times(2)).saveAndFlush(any(Transactions.class));

        ArgumentCaptor<TransactionChangedEvent> eventCaptor = ArgumentCaptor.forClass(TransactionChangedEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().getAccountId()).isEqualTo(10L);
    }

    @Test
    void syncMapping_whenSubAccountSet_filtersRowsByVaCaseInsensitivelyAndSkipsAmbiguousRows() {
        mapping.setSepayBankAccountId("ba-1");
        mapping.setSubAccount("VA001");

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(bankAccountMappingsRepository.findByIdAndUserIdAndDeletedAtIsNull(100L, 1L))
                .thenReturn(Optional.of(mapping));

        SepayTransactionItem otherVaRow = new SepayTransactionItem(
                "tx-va-other", "Vietcombank", "1017588888", "2026-12-20 08:00:00",
                BigDecimal.ZERO, new BigDecimal("10000"), BigDecimal.ZERO,
                "Other VA", null, null, null, "ba-1", "VA999", null);
        SepayTransactionItem ambiguousRow = new SepayTransactionItem(
                "tx-ambig", "Vietcombank", "1017588888", "2026-12-20 08:05:00",
                new BigDecimal("1000"), new BigDecimal("2000"), BigDecimal.ZERO,
                "Ambiguous", null, null, null, "ba-1", "va001", null);
        SepayTransactionItem validVaRow = new SepayTransactionItem(
                "tx-va-ok", "Vietcombank", "1017588888", "2026-12-20 12:10:00",
                BigDecimal.ZERO, new BigDecimal("90000"), new BigDecimal("1690000.00"),
                "Matched VA", "REF-VA", null, null, "ba-1", "va001", null);

        when(sepayApiClient.fetchTransactions(null, "ba-1"))
                .thenReturn(List.of(otherVaRow, ambiguousRow, validVaRow));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalApiId(10L, BankProvider.SEPAY, "tx-va-ok"))
                .thenReturn(false);
        when(transactionsRepository.findSoftMatchCandidates(
                10L, BankProvider.SEPAY, LocalDate.of(2026, 12, 20), new BigDecimal("90000"), CategoryType.INCOME))
                .thenReturn(List.of());
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income")).thenReturn(Optional.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));
        when(accountsRepository.findById(10L)).thenReturn(Optional.of(account));

        BankSyncResponse response = service.syncMapping("alice", 100L);

        assertThat(response.getFetchedCount()).isEqualTo(3);
        assertThat(response.getImportedCount()).isEqualTo(1);
        assertThat(response.getSkippedCount()).isEqualTo(2);
        assertThat(response.getLastApiTransactionId()).isEqualTo("tx-va-ok");
        assertThat(response.getLastReportedBalance()).isEqualByComparingTo("1690000.00");
        verify(eventPublisher).publishEvent(any(TransactionChangedEvent.class));
    }
}
