package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.SepayProperties;
import com.khanhpham.financetracker.config.SepayProperties.WebhookAuthMode;
import com.khanhpham.financetracker.dto.response.SepayWebhookResponse;
import com.khanhpham.financetracker.event.TransactionChangedEvent;
import com.khanhpham.financetracker.exception.SepayNotConfiguredException;
import com.khanhpham.financetracker.exception.SepayWebhookAuthException;
import com.khanhpham.financetracker.model.Accounts;
import com.khanhpham.financetracker.model.BankAccountMappings;
import com.khanhpham.financetracker.model.Categories;
import com.khanhpham.financetracker.model.Transactions;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.AccountType;
import com.khanhpham.financetracker.model.enums.BankProvider;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.BankAccountMappingsRepository;
import com.khanhpham.financetracker.repository.CategoriesRepository;
import com.khanhpham.financetracker.repository.TransactionsRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SepayWebhookServiceImplTest {

    private static final String SECRET = "super-secret-webhook-key";
    private static final String API_KEY = "my-sepay-api-key";
    private static final Instant FIXED_NOW = Instant.parse("2026-12-20T05:00:00Z");

    @Mock
    private BankAccountMappingsRepository bankAccountMappingsRepository;

    @Mock
    private TransactionsRepository transactionsRepository;

    @Mock
    private CategoriesRepository categoriesRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Mock
    private PlatformTransactionManager transactionManager;

    private SepayProperties properties;
    private Clock fixedClock;
    private SepayWebhookServiceImpl service;

    private Users user;
    private Accounts account;
    private BankAccountMappings mapping;
    private Categories otherIncome;
    private Categories otherExpense;

    @BeforeEach
    void setUp() {
        properties = new SepayProperties();
        properties.setEnabled(true);
        properties.setWebhookAuthMode(WebhookAuthMode.HMAC);
        properties.setWebhookSecret(SECRET);
        properties.setWebhookApiKey(API_KEY);
        properties.setWebhookMaxTimestampSkewSeconds(300L);

        fixedClock = Clock.fixed(FIXED_NOW, ZoneOffset.UTC);
        service = new SepayWebhookServiceImpl(
                properties,
                bankAccountMappingsRepository,
                transactionsRepository,
                categoriesRepository,
                eventPublisher,
                transactionManager,
                fixedClock
        );

        user = Users.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .password("encoded")
                .isActive(true)
                .build();

        account = Accounts.builder()
                .id(10L)
                .user(user)
                .name("Vietcombank")
                .type(AccountType.BANK)
                .currencyCode("VND")
                .initialBalance(new BigDecimal("1000000.00"))
                .currentBalance(new BigDecimal("1000000.00"))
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

    private String sign(long timestamp, byte[] body) throws Exception {
        byte[] prefix = (timestamp + ".").getBytes(StandardCharsets.UTF_8);
        byte[] message = new byte[prefix.length + body.length];
        System.arraycopy(prefix, 0, message, 0, prefix.length);
        System.arraycopy(body, 0, message, prefix.length, body.length);

        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return "sha256=" + HexFormat.of().formatHex(mac.doFinal(message));
    }

    private String sampleJson(long id, String transferType, String amount, String accumulated, String txDate) {
        return """
                {
                  "id": %d,
                  "gateway": "Vietcombank",
                  "transactionDate": "%s",
                  "accountNumber": "1017588888",
                  "subAccount": "",
                  "code": "SEVN63DC8E5C",
                  "content": "NGUYEN VAN A chuyen tien",
                  "transferType": "%s",
                  "description": "Fallback desc",
                  "transferAmount": %s,
                  "accumulated": %s,
                  "referenceCode": "FT24012345678",
                  "unknownFieldIgnored": "ok"
                }
                """.formatted(id, txDate, transferType, amount, accumulated);
    }

    @Test
    void processWebhook_whenDisabled_throwsSepayNotConfiguredException() throws Exception {
        properties.setEnabled(false);
        byte[] body = sampleJson(1L, "in", "50000", "1050000", "2026-12-20 12:00:00").getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        assertThatThrownBy(() -> service.processWebhook(body, sign(ts, body), String.valueOf(ts), null))
                .isInstanceOf(SepayNotConfiguredException.class);

        verifyNoInteractions(bankAccountMappingsRepository, transactionsRepository, categoriesRepository, eventPublisher);
    }

    @Test
    void processWebhook_hmacMode_whenSecretBlank_failsClosedWithAuthException() {
        properties.setWebhookSecret("   ");
        byte[] body = "{}".getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        assertThatThrownBy(() -> service.processWebhook(body, "sha256=deadbeef", String.valueOf(ts), null))
                .isInstanceOf(SepayWebhookAuthException.class);

        verifyNoInteractions(bankAccountMappingsRepository, transactionsRepository, eventPublisher);
    }

    @Test
    void processWebhook_apiKeyMode_whenKeyBlank_failsClosedWithAuthException() {
        properties.setWebhookAuthMode(WebhookAuthMode.API_KEY);
        properties.setWebhookApiKey("");
        byte[] body = "{}".getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> service.processWebhook(body, null, null, "Apikey anything"))
                .isInstanceOf(SepayWebhookAuthException.class);

        verifyNoInteractions(bankAccountMappingsRepository, transactionsRepository, eventPublisher);
    }

    @Test
    void processWebhook_hmacMode_whenInvalidOrMissingHeaders_throwsAuthException() {
        byte[] body = "{}".getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        assertThatThrownBy(() -> service.processWebhook(body, null, String.valueOf(ts), null))
                .isInstanceOf(SepayWebhookAuthException.class);
        assertThatThrownBy(() -> service.processWebhook(body, "sha256=bad", null, null))
                .isInstanceOf(SepayWebhookAuthException.class);
        assertThatThrownBy(() -> service.processWebhook(body, "sha256=bad", "not-a-number", null))
                .isInstanceOf(SepayWebhookAuthException.class);
        assertThatThrownBy(() -> service.processWebhook(body, "sha256=0000", String.valueOf(ts), null))
                .isInstanceOf(SepayWebhookAuthException.class);
    }

    @Test
    void processWebhook_hmacMode_whenTimestampSkewExceedsMax_throwsAuthException() throws Exception {
        byte[] body = sampleJson(1L, "in", "10000", "0", "2026-12-20 12:00:00").getBytes(StandardCharsets.UTF_8);
        long expiredTs = FIXED_NOW.getEpochSecond() - 301L;
        long futureTs = FIXED_NOW.getEpochSecond() + 301L;

        assertThatThrownBy(() -> service.processWebhook(body, sign(expiredTs, body), String.valueOf(expiredTs), null))
                .isInstanceOf(SepayWebhookAuthException.class);
        assertThatThrownBy(() -> service.processWebhook(body, sign(futureTs, body), String.valueOf(futureTs), null))
                .isInstanceOf(SepayWebhookAuthException.class);
    }

    @Test
    void processWebhook_hmacMode_whenEmptyRawBody_handlesWithoutNpe() throws Exception {
        long ts = FIXED_NOW.getEpochSecond();

        assertThatThrownBy(() -> service.processWebhook(null, null, String.valueOf(ts), null))
                .isInstanceOf(SepayWebhookAuthException.class);

        String validEmptySig = sign(ts, new byte[0]);
        assertThatThrownBy(() -> service.processWebhook(null, validEmptySig, String.valueOf(ts), null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid webhook JSON payload");
    }

    @Test
    void processWebhook_hmacMode_acceptsUppercaseHexAndExact300sSkew() throws Exception {
        String rawJson = "{ \"transferType\": \"in\", \"id\": 92704, \"accountNumber\": \"1017588888\", \"transferAmount\": 50000, \"transactionDate\": \"2026-12-20 12:00:00\" }";
        byte[] body = rawJson.getBytes(StandardCharsets.UTF_8);
        long boundaryTs = FIXED_NOW.getEpochSecond() - 300L;
        String upperSig = sign(boundaryTs, body).toUpperCase(Locale.ROOT);

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "92704"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income"))
                .thenReturn(Optional.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        SepayWebhookResponse response = service.processWebhook(body, upperSig, String.valueOf(boundaryTs), null);

        assertThat(response.success()).isTrue();
        assertThat(response.message()).isNull();
        verify(transactionsRepository).saveAndFlush(any(Transactions.class));
        verify(eventPublisher).publishEvent(any(TransactionChangedEvent.class));
    }

    @Test
    void processWebhook_whenMalformedJsonAfterValidAuth_throwsIllegalArgumentException() throws Exception {
        byte[] body = "{not-valid-json".getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        assertThatThrownBy(() -> service.processWebhook(body, sign(ts, body), String.valueOf(ts), null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("Invalid webhook JSON payload");

        verifyNoInteractions(bankAccountMappingsRepository, transactionsRepository, eventPublisher);
    }

    @Test
    void processWebhook_apiKeyMode_validatesPrefixAndExactSecret() {
        properties.setWebhookAuthMode(WebhookAuthMode.API_KEY);
        byte[] body = sampleJson(10L, "in", "20000", "1020000", "2026-12-20 12:00:00").getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> service.processWebhook(body, null, null, "Bearer " + API_KEY))
                .isInstanceOf(SepayWebhookAuthException.class);
        assertThatThrownBy(() -> service.processWebhook(body, null, null, "Apikey wrong-key"))
                .isInstanceOf(SepayWebhookAuthException.class);

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "10"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income"))
                .thenReturn(Optional.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        SepayWebhookResponse response = service.processWebhook(body, null, null, "apikey " + API_KEY);

        assertThat(response.success()).isTrue();
        verify(transactionsRepository).saveAndFlush(any(Transactions.class));
    }

    @Test
    void processWebhook_incomeTransfer_persistsTransactionUpdatesMappingAndPublishesEvent() throws Exception {
        byte[] body = sampleJson(92704L, "in", "5000000.00", "105000000.00", "2026-12-20 11:08:33")
                .getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "92704"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income"))
                .thenReturn(Optional.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        SepayWebhookResponse response = service.processWebhook(body, sign(ts, body), String.valueOf(ts), null);

        assertThat(response).isEqualTo(SepayWebhookResponse.ok());

        ArgumentCaptor<Transactions> txCaptor = ArgumentCaptor.forClass(Transactions.class);
        verify(transactionsRepository).saveAndFlush(txCaptor.capture());
        Transactions savedTx = txCaptor.getValue();
        assertThat(savedTx.getAmount()).isEqualByComparingTo("5000000.00");
        assertThat(savedTx.getCategory()).isEqualTo(otherIncome);
        assertThat(savedTx.getCurrencyCode()).isEqualTo("VND");
        assertThat(savedTx.getMerchant()).isEqualTo("Vietcombank");
        assertThat(savedTx.getDescription()).isEqualTo("NGUYEN VAN A chuyen tien");
        assertThat(savedTx.getTransactionDate()).isEqualTo(LocalDate.of(2026, 12, 20));
        assertThat(savedTx.getExternalProvider()).isEqualTo(BankProvider.SEPAY);
        assertThat(savedTx.getExternalWebhookId()).isEqualTo("92704");
        assertThat(savedTx.getExternalReferenceCode()).isEqualTo("FT24012345678");

        assertThat(mapping.getLastSyncedAt()).isNotNull();
        assertThat(mapping.getLastReportedBalance()).isEqualByComparingTo("105000000.00");
        assertThat(mapping.getLastReportedBalanceAt()).isEqualTo(LocalDateTime.of(2026, 12, 20, 11, 8, 33));
        verify(bankAccountMappingsRepository).save(mapping);

        ArgumentCaptor<TransactionChangedEvent> eventCaptor = ArgumentCaptor.forClass(TransactionChangedEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().getAccountId()).isEqualTo(10L);
    }

    @Test
    void processWebhook_outTransfer_usesOtherExpenseAndPositiveAmount() throws Exception {
        byte[] body = sampleJson(92705L, "out", "125000.50", "0", "2026-12-20 11:10:00")
                .getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "92705"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.EXPENSE, "Other Expense"))
                .thenReturn(Optional.of(otherExpense));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        SepayWebhookResponse response = service.processWebhook(body, sign(ts, body), String.valueOf(ts), null);

        assertThat(response.success()).isTrue();
        ArgumentCaptor<Transactions> txCaptor = ArgumentCaptor.forClass(Transactions.class);
        verify(transactionsRepository).saveAndFlush(txCaptor.capture());
        assertThat(txCaptor.getValue().getAmount()).isEqualByComparingTo("125000.50");
        assertThat(txCaptor.getValue().getCategory()).isEqualTo(otherExpense);
        assertThat(mapping.getLastReportedBalance()).isNull();
        verify(eventPublisher).publishEvent(any(TransactionChangedEvent.class));
    }

    @Test
    void processWebhook_whenDuplicatePrecheck_skipsSaveAndEvent() throws Exception {
        byte[] body = sampleJson(92704L, "in", "50000", "1050000", "2026-12-20 11:08:33")
                .getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "92704"))
                .thenReturn(true);

        SepayWebhookResponse response = service.processWebhook(body, sign(ts, body), String.valueOf(ts), null);

        assertThat(response.success()).isTrue();
        verify(transactionsRepository, never()).saveAndFlush(any());
        verify(bankAccountMappingsRepository, never()).save(any());
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void processWebhook_whenConcurrentDuplicateThrowsDataIntegrityViolation_returnsOkWithoutEvent() throws Exception {
        byte[] body = sampleJson(92704L, "in", "50000", "1050000", "2026-12-20 11:08:33")
                .getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "92704"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income"))
                .thenReturn(Optional.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key"));

        SepayWebhookResponse response = service.processWebhook(body, sign(ts, body), String.valueOf(ts), null);

        assertThat(response.success()).isTrue();
        verify(bankAccountMappingsRepository, never()).save(any());
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void processWebhook_whenOutOfOrderDelayedWebhook_ingestsTxWithoutOverwritingNewerBalance() throws Exception {
        LocalDateTime newerBalanceAt = LocalDateTime.of(2026, 12, 20, 12, 0, 0);
        mapping.setLastReportedBalance(new BigDecimal("2000000.00"));
        mapping.setLastReportedBalanceAt(newerBalanceAt);

        byte[] body = sampleJson(92706L, "in", "100000", "1500000.00", "2026-12-20 10:00:00")
                .getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "92706"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income"))
                .thenReturn(Optional.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        SepayWebhookResponse response = service.processWebhook(body, sign(ts, body), String.valueOf(ts), null);

        assertThat(response.success()).isTrue();
        verify(transactionsRepository).saveAndFlush(any(Transactions.class));
        assertThat(mapping.getLastReportedBalance()).isEqualByComparingTo("2000000.00");
        assertThat(mapping.getLastReportedBalanceAt()).isEqualTo(newerBalanceAt);
        verify(eventPublisher).publishEvent(any(TransactionChangedEvent.class));
    }

    @Test
    void processWebhook_whenBlankOrUnparseableDate_doesNotOverwriteReportedBalance() throws Exception {
        byte[] body = sampleJson(92707L, "in", "100000", "1500000.00", "invalid-date")
                .getBytes(StandardCharsets.UTF_8);
        long ts = FIXED_NOW.getEpochSecond();

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(10L, BankProvider.SEPAY, "92707"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income"))
                .thenReturn(Optional.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        SepayWebhookResponse response = service.processWebhook(body, sign(ts, body), String.valueOf(ts), null);

        assertThat(response.success()).isTrue();
        assertThat(mapping.getLastReportedBalance()).isNull();
        assertThat(mapping.getLastReportedBalanceAt()).isNull();
        assertThat(mapping.getLastSyncedAt()).isNotNull();
    }

    @Test
    void processWebhook_whenUnmappedDisabledOrInvalidPayloadFields_ignoresSafelyAndReturnsOk() throws Exception {
        long ts = FIXED_NOW.getEpochSecond();

        // 1. Unmapped account
        byte[] unmappedBody = sampleJson(1L, "in", "10000", "10000", "2026-12-20 12:00:00").getBytes(StandardCharsets.UTF_8);
        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of());
        assertThat(service.processWebhook(unmappedBody, sign(ts, unmappedBody), String.valueOf(ts), null).success()).isTrue();

        // 2. autoSyncEnabled=false
        mapping.setAutoSyncEnabled(false);
        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mapping));
        assertThat(service.processWebhook(unmappedBody, sign(ts, unmappedBody), String.valueOf(ts), null).success()).isTrue();

        // 3. Non-positive amount
        byte[] zeroAmountBody = sampleJson(2L, "in", "0", "0", "2026-12-20 12:00:00").getBytes(StandardCharsets.UTF_8);
        assertThat(service.processWebhook(zeroAmountBody, sign(ts, zeroAmountBody), String.valueOf(ts), null).success()).isTrue();

        // 4. Unknown transferType
        byte[] badTypeBody = sampleJson(3L, "unknown", "10000", "0", "2026-12-20 12:00:00").getBytes(StandardCharsets.UTF_8);
        assertThat(service.processWebhook(badTypeBody, sign(ts, badTypeBody), String.valueOf(ts), null).success()).isTrue();

        // 5. Inactive / deleted account
        mapping.setAutoSyncEnabled(true);
        account.setIsActive(false);
        assertThat(service.processWebhook(unmappedBody, sign(ts, unmappedBody), String.valueOf(ts), null).success()).isTrue();

        verifyNoInteractions(transactionsRepository, eventPublisher);
    }

    @Test
    void processWebhook_resolvesExactSubAccountAndGatewayAndFallsBackToNullSubAccount() throws Exception {
        long ts = FIXED_NOW.getEpochSecond();

        Accounts vaAccount = Accounts.builder()
                .id(20L)
                .user(user)
                .name("VA Account")
                .type(AccountType.BANK)
                .currencyCode("VND")
                .isActive(true)
                .build();

        BankAccountMappings mNullSubVcb = BankAccountMappings.builder()
                .id(101L)
                .user(user)
                .account(account)
                .provider(BankProvider.SEPAY)
                .gateway("Vietcombank")
                .accountNumber("1017588888")
                .subAccount(null)
                .autoSyncEnabled(true)
                .build();

        BankAccountMappings mExactSub = BankAccountMappings.builder()
                .id(102L)
                .user(user)
                .account(vaAccount)
                .provider(BankProvider.SEPAY)
                .gateway("MBBank")
                .accountNumber("1017588888")
                .subAccount("VA001")
                .autoSyncEnabled(true)
                .build();

        String jsonWithSub = """
                {
                  "id": 99001,
                  "gateway": "MBBank",
                  "transactionDate": "2026-12-20 12:00:00",
                  "accountNumber": "1017588888",
                  "subAccount": "va001",
                  "transferType": "in",
                  "content": "",
                  "description": "  Fallback description  ",
                  "transferAmount": 75000,
                  "accumulated": null,
                  "referenceCode": "%s"
                }
                """.formatted("R".repeat(150));
        byte[] body = jsonWithSub.getBytes(StandardCharsets.UTF_8);

        when(bankAccountMappingsRepository.findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, "1017588888"))
                .thenReturn(List.of(mNullSubVcb, mExactSub));
        when(transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(20L, BankProvider.SEPAY, "99001"))
                .thenReturn(false);
        when(categoriesRepository.findByIsDefaultTrueAndParentCategoryIsNullAndTypeAndNameIgnoreCaseAndDeletedAtIsNull(
                CategoryType.INCOME, "Other Income"))
                .thenReturn(Optional.empty());
        when(categoriesRepository.findByIsDefaultTrueAndTypeAndDeletedAtIsNull(CategoryType.INCOME))
                .thenReturn(List.of(otherIncome));
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(bankAccountMappingsRepository.save(any(BankAccountMappings.class))).thenAnswer(inv -> inv.getArgument(0));

        SepayWebhookResponse response = service.processWebhook(body, sign(ts, body), String.valueOf(ts), null);

        assertThat(response.success()).isTrue();
        ArgumentCaptor<Transactions> txCaptor = ArgumentCaptor.forClass(Transactions.class);
        verify(transactionsRepository).saveAndFlush(txCaptor.capture());
        Transactions saved = txCaptor.getValue();
        assertThat(saved.getAccount().getId()).isEqualTo(20L);
        assertThat(saved.getDescription()).isEqualTo("Fallback description");
        assertThat(saved.getExternalReferenceCode()).hasSize(128);
        verify(eventPublisher).publishEvent(any(TransactionChangedEvent.class));
    }
}
