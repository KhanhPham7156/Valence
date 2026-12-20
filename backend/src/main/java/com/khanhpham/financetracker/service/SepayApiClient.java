package com.khanhpham.financetracker.service;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.khanhpham.financetracker.config.SepayProperties;
import com.khanhpham.financetracker.dto.response.RemoteSepayAccountResponse;
import com.khanhpham.financetracker.exception.SepayIntegrationException;
import com.khanhpham.financetracker.exception.SepayNotConfiguredException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
public class SepayApiClient {

    private static final int PER_PAGE = 100;
    private static final long PAGE_PAUSE_MILLIS = 350L;
    private static final int MAX_ATTEMPTS = 3;
    private static final long INITIAL_BACKOFF_MILLIS = 500L;

    @FunctionalInterface
    public interface Sleeper {
        void sleep(long millis) throws InterruptedException;
    }

    public record SepayTransactionItem(
            String id,
            String bankBrandName,
            String accountNumber,
            String transactionDate,
            BigDecimal amountOut,
            BigDecimal amountIn,
            BigDecimal accumulated,
            String transactionContent,
            String referenceNumber,
            String code,
            String subAccount,
            String bankAccountId,
            String va,
            String vaId
    ) {
    }

    private final SepayProperties sepayProperties;
    private final RestClient restClient;
    private final Sleeper sleeper;
    private final ObjectMapper objectMapper;

    @Autowired
    public SepayApiClient(SepayProperties sepayProperties) {
        this(sepayProperties, RestClient.builder(), Thread::sleep);
    }

    SepayApiClient(SepayProperties sepayProperties, RestClient.Builder restClientBuilder, Sleeper sleeper) {
        this.sepayProperties = sepayProperties;
        this.restClient = restClientBuilder.build();
        this.sleeper = sleeper;
        this.objectMapper = new ObjectMapper()
                .registerModule(new JavaTimeModule())
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    public List<RemoteSepayAccountResponse> getBankAccounts() {
        String apiToken = requireApiToken();
        String url = normalizeBaseUrl(sepayProperties.getApiBaseUrl()) + "/bank-accounts";

        String rawBody = executeGetWithRetry(url, apiToken);
        SepayBankAccountsEnvelope envelope = parseJson(rawBody, SepayBankAccountsEnvelope.class);
        if (envelope == null || envelope.data() == null) {
            return List.of();
        }

        return envelope.data().stream()
                .map(item -> RemoteSepayAccountResponse.builder()
                        .sepayBankAccountId(trimToNull(item.id()))
                        .bankBrandName(StringUtils.hasText(item.bankBrandName())
                                ? item.bankBrandName().trim()
                                : trimToNull(item.bankShortName()))
                        .accountNumber(trimToNull(item.accountNumber()))
                        .accountHolderName(trimToNull(item.accountHolderName()))
                        .accumulated(item.accumulated())
                        .active(parseActive(item.active()))
                        .build())
                .toList();
    }

    public List<SepayTransactionItem> fetchTransactions(String sinceId, String bankAccountId) {
        String apiToken = requireApiToken();
        String baseUrl = normalizeBaseUrl(sepayProperties.getApiBaseUrl());

        List<SepayTransactionItem> allItems = new ArrayList<>();
        int page = 1;
        boolean hasMore = true;

        while (hasMore) {
            if (page > 1) {
                sleepQuietly(PAGE_PAUSE_MILLIS);
            }

            UriComponentsBuilder uriBuilder = UriComponentsBuilder
                    .fromUriString(baseUrl + "/transactions")
                    .queryParam("per_page", PER_PAGE)
                    .queryParam("transaction_date_sort", "asc")
                    .queryParam("page", page);

            if (StringUtils.hasText(sinceId)) {
                uriBuilder.queryParam("since_id", sinceId.trim());
            }
            if (StringUtils.hasText(bankAccountId)) {
                uriBuilder.queryParam("bank_account_id", bankAccountId.trim());
            }

            String rawBody = executeGetWithRetry(uriBuilder.build(true).toUriString(), apiToken);
            SepayTransactionsEnvelope envelope = parseJson(rawBody, SepayTransactionsEnvelope.class);

            if (envelope != null && envelope.data() != null) {
                for (SepayTransactionPayload row : envelope.data()) {
                    allItems.add(toTransactionItem(row));
                }
            }

            boolean pageHasItems = envelope != null && envelope.data() != null && !envelope.data().isEmpty();
            hasMore = pageHasItems
                    && envelope.meta() != null
                    && envelope.meta().pagination() != null
                    && Boolean.TRUE.equals(envelope.meta().pagination().hasMore());
            page++;
        }

        return allItems;
    }

    private String executeGetWithRetry(String url, String apiToken) {
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try {
                return restClient.get()
                        .uri(url)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiToken)
                        .retrieve()
                        .body(String.class);
            } catch (HttpClientErrorException.TooManyRequests ex) {
                handleRateLimit(attempt, ex);
            } catch (HttpStatusCodeException ex) {
                if (ex.getStatusCode().value() == HttpStatus.TOO_MANY_REQUESTS.value()) {
                    handleRateLimit(attempt, ex);
                } else {
                    log.warn("SePay API request failed with status={}", ex.getStatusCode().value());
                    throw new SepayIntegrationException(
                            "SePay API request failed with status " + ex.getStatusCode().value(), ex);
                }
            } catch (RestClientException ex) {
                log.warn("SePay API request failed due to transport error");
                throw new SepayIntegrationException("Failed to communicate with SePay API", ex);
            }
        }
        throw new SepayIntegrationException("SePay API rate limit exceeded");
    }

    private void handleRateLimit(int attempt, Exception ex) {
        if (attempt >= MAX_ATTEMPTS) {
            log.warn("SePay API rate limit exceeded after {} attempts", MAX_ATTEMPTS);
            throw new SepayIntegrationException("SePay API rate limit exceeded after retries", ex);
        }
        long backoffMillis = INITIAL_BACKOFF_MILLIS * (1L << (attempt - 1));
        log.warn("SePay API returned 429; retrying attempt {}/{} after {}ms", attempt + 1, MAX_ATTEMPTS, backoffMillis);
        sleepQuietly(backoffMillis);
    }

    private void sleepQuietly(long millis) {
        try {
            sleeper.sleep(millis);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new SepayIntegrationException("Interrupted while waiting for SePay API rate limit", ex);
        }
    }

    private <T> T parseJson(String rawBody, Class<T> targetType) {
        if (!StringUtils.hasText(rawBody)) {
            return null;
        }
        try {
            return objectMapper.readValue(rawBody, targetType);
        } catch (IOException ex) {
            log.warn("Failed to parse SePay API response into {}: {}", targetType.getSimpleName(), ex.getMessage());
            throw new SepayIntegrationException("Invalid JSON response from SePay API", ex);
        }
    }

    private SepayTransactionItem toTransactionItem(SepayTransactionPayload row) {
        String brandName = StringUtils.hasText(row.bankBrandName())
                ? row.bankBrandName().trim()
                : trimToNull(row.bankShortName());
        String content = StringUtils.hasText(row.transactionContent())
                ? row.transactionContent().trim()
                : trimToNull(row.content());
        String ref = StringUtils.hasText(row.referenceNumber())
                ? row.referenceNumber().trim()
                : trimToNull(row.referenceCode());

        return new SepayTransactionItem(
                trimToNull(row.id()),
                brandName,
                trimToNull(row.accountNumber()),
                trimToNull(row.transactionDate()),
                row.amountOut(),
                row.amountIn(),
                row.accumulated(),
                content,
                ref,
                trimToNull(row.code()),
                trimToNull(row.subAccount()),
                trimToNull(row.bankAccountId()),
                trimToNull(row.va()),
                trimToNull(row.vaId())
        );
    }

    private String requireApiToken() {
        String token = sepayProperties.getApiToken();
        if (!StringUtils.hasText(token)) {
            throw new SepayNotConfiguredException("SePay API token is not configured");
        }
        return token.trim();
    }

    private String normalizeBaseUrl(String rawBaseUrl) {
        if (!StringUtils.hasText(rawBaseUrl)) {
            throw new SepayNotConfiguredException("SePay API base URL is not configured");
        }
        String trimmed = rawBaseUrl.trim();
        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }
        return trimmed;
    }

    private Boolean parseActive(Object raw) {
        if (raw == null) {
            return null;
        }
        if (raw instanceof Boolean value) {
            return value;
        }
        if (raw instanceof Number number) {
            return number.intValue() != 0;
        }
        if (raw instanceof String text) {
            String trimmed = text.trim();
            if ("1".equals(trimmed) || "true".equalsIgnoreCase(trimmed)) {
                return Boolean.TRUE;
            }
            if ("0".equals(trimmed) || "false".equalsIgnoreCase(trimmed)) {
                return Boolean.FALSE;
            }
        }
        return null;
    }

    private String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private record SepayBankAccountsEnvelope(List<SepayBankAccountPayload> data) {
    }

    private record SepayBankAccountPayload(
            String id,
            @JsonProperty("bank_brand_name") String bankBrandName,
            @JsonProperty("bank_short_name") String bankShortName,
            @JsonProperty("account_number") String accountNumber,
            @JsonProperty("account_holder_name") String accountHolderName,
            BigDecimal accumulated,
            Object active
    ) {
    }

    private record SepayTransactionsEnvelope(
            List<SepayTransactionPayload> data,
            SepayMeta meta
    ) {
    }

    private record SepayMeta(SepayPagination pagination) {
    }

    private record SepayPagination(@JsonProperty("has_more") Boolean hasMore) {
    }

    private record SepayTransactionPayload(
            String id,
            @JsonProperty("bank_brand_name") String bankBrandName,
            @JsonProperty("bank_short_name") String bankShortName,
            @JsonProperty("account_number") String accountNumber,
            @JsonProperty("transaction_date") String transactionDate,
            @JsonProperty("amount_out") BigDecimal amountOut,
            @JsonProperty("amount_in") BigDecimal amountIn,
            BigDecimal accumulated,
            @JsonProperty("transaction_content") String transactionContent,
            String content,
            @JsonProperty("reference_number") String referenceNumber,
            @JsonProperty("reference_code") String referenceCode,
            String code,
            @JsonProperty("sub_account") String subAccount,
            @JsonProperty("bank_account_id") String bankAccountId,
            String va,
            @JsonProperty("va_id") String vaId
    ) {
    }
}
