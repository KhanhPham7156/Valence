package com.khanhpham.financetracker.service.impl;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.khanhpham.financetracker.config.SepayProperties;
import com.khanhpham.financetracker.config.SepayProperties.WebhookAuthMode;
import com.khanhpham.financetracker.dto.request.SepayWebhookPayload;
import com.khanhpham.financetracker.dto.response.SepayWebhookResponse;
import com.khanhpham.financetracker.event.TransactionChangedEvent;
import com.khanhpham.financetracker.exception.SepayNotConfiguredException;
import com.khanhpham.financetracker.exception.SepayWebhookAuthException;
import com.khanhpham.financetracker.model.Accounts;
import com.khanhpham.financetracker.model.BankAccountMappings;
import com.khanhpham.financetracker.model.Categories;
import com.khanhpham.financetracker.model.Transactions;
import com.khanhpham.financetracker.model.enums.BankProvider;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import com.khanhpham.financetracker.repository.BankAccountMappingsRepository;
import com.khanhpham.financetracker.repository.CategoriesRepository;
import com.khanhpham.financetracker.repository.TransactionsRepository;
import com.khanhpham.financetracker.service.SecurityAuditService;
import com.khanhpham.financetracker.service.SepayWebhookService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

@Slf4j
@Service
public class SepayWebhookServiceImpl implements SepayWebhookService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter SEPAY_DATE_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final int MAX_MERCHANT_LENGTH = 255;
    private static final int MAX_REFERENCE_CODE_LENGTH = 128;

    private final SepayProperties sepayProperties;
    private final BankAccountMappingsRepository bankAccountMappingsRepository;
    private final TransactionsRepository transactionsRepository;
    private final CategoriesRepository categoriesRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final TransactionTemplate requiresNewTransactionTemplate;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;
    private final ObjectMapper objectMapper;

    @Autowired(required = false)
    private SecurityAuditService securityAuditService;

    @Autowired
    public SepayWebhookServiceImpl(
            SepayProperties sepayProperties,
            BankAccountMappingsRepository bankAccountMappingsRepository,
            TransactionsRepository transactionsRepository,
            CategoriesRepository categoriesRepository,
            ApplicationEventPublisher eventPublisher,
            PlatformTransactionManager transactionManager
    ) {
        this(
                sepayProperties,
                bankAccountMappingsRepository,
                transactionsRepository,
                categoriesRepository,
                eventPublisher,
                transactionManager,
                Clock.systemUTC()
        );
    }

    SepayWebhookServiceImpl(
            SepayProperties sepayProperties,
            BankAccountMappingsRepository bankAccountMappingsRepository,
            TransactionsRepository transactionsRepository,
            CategoriesRepository categoriesRepository,
            ApplicationEventPublisher eventPublisher,
            PlatformTransactionManager transactionManager,
            Clock clock
    ) {
        this.sepayProperties = sepayProperties;
        this.bankAccountMappingsRepository = bankAccountMappingsRepository;
        this.transactionsRepository = transactionsRepository;
        this.categoriesRepository = categoriesRepository;
        this.eventPublisher = eventPublisher;
        this.requiresNewTransactionTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTransactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.clock = clock;
        this.objectMapper = new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    @Override
    public SepayWebhookResponse processWebhook(
            byte[] rawBody,
            String signatureHeader,
            String timestampHeader,
            String authorizationHeader
    ) {
        if (!sepayProperties.isEnabled()) {
            throw new SepayNotConfiguredException("SePay webhook integration is disabled");
        }

        byte[] bodyBytes = rawBody != null ? rawBody : new byte[0];
        try {
            verifyAuthentication(bodyBytes, signatureHeader, timestampHeader, authorizationHeader);
        } catch (SepayWebhookAuthException ex) {
            if (securityAuditService != null) {
                securityAuditService.recordEvent(null, null, SecurityAuditEventType.SEPAY_WEBHOOK_AUTH_FAILED, null, null, ex.getMessage());
            }
            throw ex;
        }

        SepayWebhookPayload payload = parsePayload(bodyBytes);
        if (payload == null || payload.id() == null || !StringUtils.hasText(payload.accountNumber())) {
            log.info("Ignoring SePay webhook event with missing id or accountNumber");
            return SepayWebhookResponse.ok();
        }

        if (payload.transferAmount() == null || payload.transferAmount().compareTo(BigDecimal.ZERO) <= 0) {
            log.info("Ignoring SePay webhook id={} with non-positive transferAmount", payload.id());
            return SepayWebhookResponse.ok();
        }

        CategoryType categoryType = resolveCategoryType(payload.transferType());
        if (categoryType == null) {
            log.info("Ignoring SePay webhook id={} with unsupported transferType", payload.id());
            return SepayWebhookResponse.ok();
        }

        String accountNumber = payload.accountNumber().trim();
        List<BankAccountMappings> candidates = bankAccountMappingsRepository
                .findByProviderAndAccountNumberAndDeletedAtIsNull(BankProvider.SEPAY, accountNumber);

        BankAccountMappings mapping = resolveMapping(candidates, payload.subAccount(), payload.gateway());
        if (mapping == null) {
            log.info("Ignoring SePay webhook id={} for unmapped account {}",
                    payload.id(), maskAccountNumber(accountNumber));
            return SepayWebhookResponse.ok();
        }

        Accounts account = mapping.getAccount();
        if (!Boolean.TRUE.equals(mapping.getAutoSyncEnabled())
                || account == null
                || account.getDeletedAt() != null
                || Boolean.FALSE.equals(account.getIsActive())) {
            log.info("Ignoring SePay webhook id={} for disabled/inactive mapping on account {}",
                    payload.id(), maskAccountNumber(accountNumber));
            return SepayWebhookResponse.ok();
        }

        String externalWebhookId = String.valueOf(payload.id());
        if (transactionsRepository.existsByAccountIdAndExternalProviderAndExternalWebhookId(
                account.getId(), BankProvider.SEPAY, externalWebhookId)) {
            log.info("Ignoring duplicate SePay webhook id={} for accountId={} ({})",
                    payload.id(), account.getId(), maskAccountNumber(accountNumber));
            return SepayWebhookResponse.ok();
        }

        Categories category = resolveDefaultCategory(categoryType);
        LocalDateTime parsedTxDateTime = parseTransactionDate(payload.transactionDate());
        LocalDate txDate = parsedTxDateTime != null
                ? parsedTxDateTime.toLocalDate()
                : LocalDate.now(clock.withZone(VIETNAM_ZONE));

        String currencyCode = StringUtils.hasText(account.getCurrencyCode())
                ? account.getCurrencyCode().trim().toUpperCase(Locale.ROOT)
                : "VND";

        String description = StringUtils.hasText(payload.content())
                ? payload.content().trim()
                : trimToNull(payload.description());

        Transactions transaction = Transactions.builder()
                .user(mapping.getUser() != null ? mapping.getUser() : account.getUser())
                .account(account)
                .category(category)
                .amount(payload.transferAmount())
                .currencyCode(currencyCode)
                .merchant(truncate(trimToNull(payload.gateway()), MAX_MERCHANT_LENGTH))
                .description(description)
                .transactionDate(txDate)
                .externalProvider(BankProvider.SEPAY)
                .externalWebhookId(externalWebhookId)
                .externalReferenceCode(truncate(trimToNull(payload.referenceCode()), MAX_REFERENCE_CODE_LENGTH))
                .build();

        try {
            Boolean persisted = requiresNewTransactionTemplate.execute(status -> {
                transactionsRepository.saveAndFlush(transaction);
                return Boolean.TRUE;
            });
            if (!Boolean.TRUE.equals(persisted)) {
                return SepayWebhookResponse.ok();
            }
        } catch (DataIntegrityViolationException ex) {
            log.info("Ignoring concurrent duplicate SePay webhook id={} for accountId={} ({})",
                    payload.id(), account.getId(), maskAccountNumber(accountNumber));
            return SepayWebhookResponse.ok();
        }

        LocalDateTime syncedAt = LocalDateTime.now(clock.withZone(VIETNAM_ZONE));
        transactionTemplate.executeWithoutResult(status -> {
            mapping.setLastSyncedAt(syncedAt);
            if (parsedTxDateTime != null
                    && payload.accumulated() != null
                    && payload.accumulated().compareTo(BigDecimal.ZERO) > 0
                    && (mapping.getLastReportedBalanceAt() == null
                    || !parsedTxDateTime.isBefore(mapping.getLastReportedBalanceAt()))) {
                mapping.setLastReportedBalance(payload.accumulated());
                mapping.setLastReportedBalanceAt(parsedTxDateTime);
            }
            bankAccountMappingsRepository.save(mapping);
        });

        eventPublisher.publishEvent(new TransactionChangedEvent(account.getId()));
        log.info("Processed SePay webhook id={} type={} amount={} gateway={} accountId={} ({})",
                payload.id(), categoryType, payload.transferAmount(),
                trimToNull(payload.gateway()), account.getId(), maskAccountNumber(accountNumber));

        return SepayWebhookResponse.ok();
    }

    private void verifyAuthentication(
            byte[] bodyBytes,
            String signatureHeader,
            String timestampHeader,
            String authorizationHeader
    ) {
        WebhookAuthMode authMode = sepayProperties.getWebhookAuthMode();
        if (authMode == null) {
            throw new SepayWebhookAuthException("Invalid webhook authentication");
        }

        switch (authMode) {
            case HMAC -> verifyHmac(bodyBytes, signatureHeader, timestampHeader);
            case API_KEY -> verifyApiKey(authorizationHeader);
        }
    }

    private void verifyHmac(byte[] bodyBytes, String signatureHeader, String timestampHeader) {
        String secret = sepayProperties.getWebhookSecret();
        if (!StringUtils.hasText(secret)) {
            throw new SepayWebhookAuthException("Webhook authentication is not configured");
        }
        if (!StringUtils.hasText(timestampHeader) || !StringUtils.hasText(signatureHeader)) {
            throw new SepayWebhookAuthException("Invalid webhook authentication");
        }

        String trimmedTimestamp = timestampHeader.trim();
        long timestampSeconds;
        try {
            timestampSeconds = Long.parseLong(trimmedTimestamp);
        } catch (NumberFormatException ex) {
            throw new SepayWebhookAuthException("Invalid webhook authentication");
        }

        long nowSeconds = clock.instant().getEpochSecond();
        long skew = Math.abs(nowSeconds - timestampSeconds);
        if (skew > sepayProperties.getWebhookMaxTimestampSkewSeconds()) {
            throw new SepayWebhookAuthException("Invalid webhook authentication");
        }

        String expectedHex = computeHmacSha256Hex(secret, trimmedTimestamp, bodyBytes);
        String incomingHex = normalizeSignatureHex(signatureHeader);

        if (!MessageDigest.isEqual(
                expectedHex.getBytes(StandardCharsets.UTF_8),
                incomingHex.getBytes(StandardCharsets.UTF_8))) {
            throw new SepayWebhookAuthException("Invalid webhook authentication");
        }
    }

    private void verifyApiKey(String authorizationHeader) {
        String configuredKey = sepayProperties.getWebhookApiKey();
        if (!StringUtils.hasText(configuredKey)) {
            throw new SepayWebhookAuthException("Webhook authentication is not configured");
        }
        if (authorizationHeader == null
                || authorizationHeader.length() <= 7
                || !authorizationHeader.regionMatches(true, 0, "Apikey ", 0, 7)) {
            throw new SepayWebhookAuthException("Invalid webhook authentication");
        }

        String providedKey = authorizationHeader.substring(7);
        if (!MessageDigest.isEqual(
                configuredKey.getBytes(StandardCharsets.UTF_8),
                providedKey.getBytes(StandardCharsets.UTF_8))) {
            throw new SepayWebhookAuthException("Invalid webhook authentication");
        }
    }

    private String computeHmacSha256Hex(String secret, String timestamp, byte[] bodyBytes) {
        try {
            byte[] prefix = (timestamp + ".").getBytes(StandardCharsets.UTF_8);
            byte[] message = new byte[prefix.length + bodyBytes.length];
            System.arraycopy(prefix, 0, message, 0, prefix.length);
            System.arraycopy(bodyBytes, 0, message, prefix.length, bodyBytes.length);

            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(message));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256 signature", ex);
        }
    }

    private String normalizeSignatureHex(String signatureHeader) {
        String trimmed = signatureHeader.trim();
        if (trimmed.length() >= 7 && trimmed.regionMatches(true, 0, "sha256=", 0, 7)) {
            trimmed = trimmed.substring(7).trim();
        }
        return trimmed.toLowerCase(Locale.ROOT);
    }

    private SepayWebhookPayload parsePayload(byte[] bodyBytes) {
        if (bodyBytes.length == 0) {
            throw new IllegalArgumentException("Invalid webhook JSON payload");
        }
        try {
            return objectMapper.readValue(bodyBytes, SepayWebhookPayload.class);
        } catch (IOException ex) {
            log.warn("Malformed SePay webhook JSON payload");
            throw new IllegalArgumentException("Invalid webhook JSON payload");
        }
    }

    private CategoryType resolveCategoryType(String transferType) {
        if (!StringUtils.hasText(transferType)) {
            return null;
        }
        String normalized = transferType.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "in" -> CategoryType.INCOME;
            case "out" -> CategoryType.EXPENSE;
            default -> null;
        };
    }

    private BankAccountMappings resolveMapping(
            List<BankAccountMappings> candidates,
            String payloadSubAccount,
            String payloadGateway
    ) {
        if (candidates == null || candidates.isEmpty()) {
            return null;
        }

        List<BankAccountMappings> subMatched;
        if (StringUtils.hasText(payloadSubAccount)) {
            String normalizedSub = payloadSubAccount.trim();
            List<BankAccountMappings> exactSub = candidates.stream()
                    .filter(m -> StringUtils.hasText(m.getSubAccount())
                            && m.getSubAccount().trim().equalsIgnoreCase(normalizedSub))
                    .toList();
            subMatched = !exactSub.isEmpty()
                    ? exactSub
                    : candidates.stream().filter(m -> !StringUtils.hasText(m.getSubAccount())).toList();
        } else {
            subMatched = candidates.stream()
                    .filter(m -> !StringUtils.hasText(m.getSubAccount()))
                    .toList();
        }

        if (subMatched.isEmpty()) {
            return null;
        }

        if (subMatched.size() > 1 && StringUtils.hasText(payloadGateway)) {
            String normalizedGateway = payloadGateway.trim();
            List<BankAccountMappings> gatewayMatched = subMatched.stream()
                    .filter(m -> StringUtils.hasText(m.getGateway())
                            && m.getGateway().trim().equalsIgnoreCase(normalizedGateway))
                    .toList();
            if (!gatewayMatched.isEmpty()) {
                return gatewayMatched.get(0);
            }
            List<BankAccountMappings> wildcardGateway = subMatched.stream()
                    .filter(m -> !StringUtils.hasText(m.getGateway()))
                    .toList();
            if (!wildcardGateway.isEmpty()) {
                return wildcardGateway.get(0);
            }
        }

        return subMatched.get(0);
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
