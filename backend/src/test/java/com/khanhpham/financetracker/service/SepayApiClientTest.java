package com.khanhpham.financetracker.service;

import com.khanhpham.financetracker.config.SepayProperties;
import com.khanhpham.financetracker.dto.response.RemoteSepayAccountResponse;
import com.khanhpham.financetracker.exception.SepayIntegrationException;
import com.khanhpham.financetracker.exception.SepayNotConfiguredException;
import com.khanhpham.financetracker.service.SepayApiClient.SepayTransactionItem;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class SepayApiClientTest {

    private SepayProperties properties;
    private MockRestServiceServer mockServer;
    private List<Long> sleepDurations;
    private SepayApiClient client;

    @BeforeEach
    void setUp() {
        properties = new SepayProperties();
        properties.setApiBaseUrl("https://userapi.sepay.vn/v2");
        properties.setApiToken("test-sepay-token");

        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        sleepDurations = new ArrayList<>();
        client = new SepayApiClient(properties, builder, sleepDurations::add);
    }

    @Test
    void getBankAccounts_whenApiTokenBlank_throwsSepayNotConfiguredException() {
        properties.setApiToken("  ");

        assertThatThrownBy(() -> client.getBankAccounts())
                .isInstanceOf(SepayNotConfiguredException.class);

        mockServer.verify();
    }

    @Test
    void fetchTransactions_whenApiTokenBlank_throwsSepayNotConfiguredException() {
        properties.setApiToken("");

        assertThatThrownBy(() -> client.fetchTransactions(null, null))
                .isInstanceOf(SepayNotConfiguredException.class);

        mockServer.verify();
    }

    @Test
    void getBankAccounts_parsesResponseIncludingShortNameFallback() {
        String responseJson = """
                {
                  "status": 200,
                  "data": [
                    {
                      "id": "ba-uuid-1",
                      "bank_brand_name": "Vietcombank",
                      "account_number": "1017588888",
                      "account_holder_name": "NGUYEN VAN A",
                      "accumulated": 10500000.50,
                      "active": true
                    },
                    {
                      "id": "ba-uuid-2",
                      "bank_short_name": "MBBank",
                      "account_number": "0987654321",
                      "account_holder_name": "TRAN VAN B",
                      "accumulated": 0,
                      "active": false
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/bank-accounts"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer test-sepay-token"))
                .andRespond(withSuccess(responseJson, MediaType.APPLICATION_JSON));

        List<RemoteSepayAccountResponse> accounts = client.getBankAccounts();

        mockServer.verify();
        assertThat(accounts).hasSize(2);
        assertThat(accounts.get(0).getSepayBankAccountId()).isEqualTo("ba-uuid-1");
        assertThat(accounts.get(0).getBankBrandName()).isEqualTo("Vietcombank");
        assertThat(accounts.get(0).getAccountNumber()).isEqualTo("1017588888");
        assertThat(accounts.get(0).getAccountHolderName()).isEqualTo("NGUYEN VAN A");
        assertThat(accounts.get(0).getAccumulated()).isEqualByComparingTo("10500000.50");
        assertThat(accounts.get(0).getActive()).isTrue();

        assertThat(accounts.get(1).getSepayBankAccountId()).isEqualTo("ba-uuid-2");
        assertThat(accounts.get(1).getBankBrandName()).isEqualTo("MBBank");
        assertThat(accounts.get(1).getActive()).isFalse();
    }

    @Test
    void getBankAccounts_parsesV2IntegerAndStringActiveFlags() {
        String responseJson = """
                {
                  "status": "success",
                  "data": [
                    {
                      "id": "f9e8d7c6-b5a4-3210-fedc-ba0987654321",
                      "account_holder_name": "CONG TY CP VINA TECH",
                      "account_number": "19033256789",
                      "accumulated": 23500000,
                      "active": 1,
                      "bank_short_name": "ACB"
                    },
                    {
                      "id": "ba-uuid-inactive",
                      "account_holder_name": "NGUYEN VAN B",
                      "account_number": "0123456789",
                      "accumulated": 0,
                      "active": 0,
                      "bank_short_name": "Vietcombank"
                    },
                    {
                      "id": "ba-uuid-str-1",
                      "account_holder_name": "NGUYEN VAN C",
                      "account_number": "111222333",
                      "accumulated": 1000,
                      "active": "1",
                      "bank_short_name": "MBBank"
                    },
                    {
                      "id": "ba-uuid-str-0",
                      "account_holder_name": "NGUYEN VAN D",
                      "account_number": "444555666",
                      "accumulated": 0,
                      "active": "0",
                      "bank_short_name": "BIDV"
                    }
                  ],
                  "meta": {
                    "pagination": {
                      "total": 4,
                      "per_page": 20,
                      "current_page": 1,
                      "last_page": 1,
                      "has_more": false
                    }
                  }
                }
                """;

        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/bank-accounts"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer test-sepay-token"))
                .andRespond(withSuccess(responseJson, MediaType.APPLICATION_JSON));

        List<RemoteSepayAccountResponse> accounts = client.getBankAccounts();

        mockServer.verify();
        assertThat(accounts).hasSize(4);
        assertThat(accounts.get(0).getActive()).isTrue();
        assertThat(accounts.get(0).getBankBrandName()).isEqualTo("ACB");
        assertThat(accounts.get(1).getActive()).isFalse();
        assertThat(accounts.get(2).getActive()).isTrue();
        assertThat(accounts.get(3).getActive()).isFalse();
    }

    @Test
    void fetchTransactions_paginatesAllPagesWithSinceIdBankAccountIdAndRateLimitPause() {
        String page1Json = """
                {
                  "status": 200,
                  "data": [
                    {
                      "id": "tx-uuid-1",
                      "bank_brand_name": "Vietcombank",
                      "account_number": "1017588888",
                      "transaction_date": "2026-12-20 09:00:00",
                      "amount_out": 0,
                      "amount_in": 500000.00,
                      "accumulated": 10500000.00,
                      "transaction_content": "Salary transfer",
                      "reference_number": "FT001",
                      "code": "PAY1",
                      "sub_account": null,
                      "bank_account_id": "ba-uuid-1",
                      "va": "VA001",
                      "va_id": "va-uuid-1"
                    }
                  ],
                  "meta": {
                    "pagination": {
                      "has_more": true
                    }
                  }
                }
                """;

        String page2Json = """
                {
                  "status": 200,
                  "data": [
                    {
                      "id": "tx-uuid-2",
                      "bank_brand_name": "Vietcombank",
                      "account_number": "1017588888",
                      "transaction_date": "2026-12-20 10:30:00",
                      "amount_out": 120000.25,
                      "amount_in": 0,
                      "accumulated": 10379999.75,
                      "transaction_content": "Coffee",
                      "reference_number": "FT002",
                      "bank_account_id": "ba-uuid-1"
                    }
                  ],
                  "meta": {
                    "pagination": {
                      "has_more": false
                    }
                  }
                }
                """;

        mockServer.expect(requestTo(
                        "https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1&since_id=tx-prev&bank_account_id=ba-uuid-1"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer test-sepay-token"))
                .andRespond(withSuccess(page1Json, MediaType.APPLICATION_JSON));

        mockServer.expect(requestTo(
                        "https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=2&since_id=tx-prev&bank_account_id=ba-uuid-1"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer test-sepay-token"))
                .andRespond(withSuccess(page2Json, MediaType.APPLICATION_JSON));

        List<SepayTransactionItem> items = client.fetchTransactions("tx-prev", "ba-uuid-1");

        mockServer.verify();
        assertThat(items).hasSize(2);
        assertThat(items.get(0).id()).isEqualTo("tx-uuid-1");
        assertThat(items.get(0).amountIn()).isEqualByComparingTo("500000.00");
        assertThat(items.get(0).referenceNumber()).isEqualTo("FT001");
        assertThat(items.get(0).va()).isEqualTo("VA001");
        assertThat(items.get(1).id()).isEqualTo("tx-uuid-2");
        assertThat(items.get(1).amountOut()).isEqualByComparingTo("120000.25");

        assertThat(sleepDurations).hasSize(1);
        assertThat(sleepDurations.get(0)).isGreaterThanOrEqualTo(350L);
    }

    @Test
    void fetchTransactions_when429Returned_retriesWithExponentialBackoffAndSucceeds() {
        String successJson = """
                {
                  "status": 200,
                  "data": [],
                  "meta": { "pagination": { "has_more": false } }
                }
                """;

        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1"))
                .andRespond(withSuccess(successJson, MediaType.APPLICATION_JSON));

        List<SepayTransactionItem> items = client.fetchTransactions(null, null);

        mockServer.verify();
        assertThat(items).isEmpty();
        assertThat(sleepDurations).hasSize(2);
        assertThat(sleepDurations.get(1)).isGreaterThan(sleepDurations.get(0));
    }

    @Test
    void fetchTransactions_when429Exhausted_throwsSepayIntegrationException() {
        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));
        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1"))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> client.fetchTransactions(null, null))
                .isInstanceOf(SepayIntegrationException.class);

        mockServer.verify();
        assertThat(sleepDurations).hasSize(2);
    }

    @Test
    void getBankAccounts_whenUpstreamServerError_throwsSepayIntegrationException() {
        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/bank-accounts"))
                .andRespond(withStatus(HttpStatus.BAD_GATEWAY));

        assertThatThrownBy(() -> client.getBankAccounts())
                .isInstanceOf(SepayIntegrationException.class);

        mockServer.verify();
    }

    @Test
    void fetchTransactions_handlesFallbackContentAndReferenceCodeFields() {
        String json = """
                {
                  "status": 200,
                  "data": [
                    {
                      "id": "tx-fallback",
                      "bank_short_name": "ACB",
                      "account_number": "12345678",
                      "transaction_date": "2026-12-20 14:00:00",
                      "amount_out": 0,
                      "amount_in": 100000,
                      "content": "Fallback content",
                      "reference_code": "REF-FALLBACK"
                    }
                  ],
                  "meta": { "pagination": { "has_more": false } }
                }
                """;

        mockServer.expect(requestTo("https://userapi.sepay.vn/v2/transactions?per_page=100&transaction_date_sort=asc&page=1"))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        List<SepayTransactionItem> items = client.fetchTransactions(null, null);

        mockServer.verify();
        assertThat(items).hasSize(1);
        assertThat(items.get(0).bankBrandName()).isEqualTo("ACB");
        assertThat(items.get(0).transactionContent()).isEqualTo("Fallback content");
        assertThat(items.get(0).referenceNumber()).isEqualTo("REF-FALLBACK");
    }
}
