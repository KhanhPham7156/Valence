package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.dto.request.UpdateTransactionRequest;
import com.khanhpham.financetracker.event.listener.AccountBalanceEventListener;
import com.khanhpham.financetracker.exception.TransactionNotFoundException;
import com.khanhpham.financetracker.model.Accounts;
import com.khanhpham.financetracker.model.Categories;
import com.khanhpham.financetracker.model.Transactions;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.AccountType;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.AccountsRepository;
import com.khanhpham.financetracker.repository.BankAccountMappingsRepository;
import com.khanhpham.financetracker.repository.CategoriesRepository;
import com.khanhpham.financetracker.repository.ReceiptsRepository;
import com.khanhpham.financetracker.repository.TransactionsRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.service.TransactionsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;

@SpringJUnitConfig(classes = {
        TransactionsServiceImpl.class,
        AccountBalanceEventListener.class,
        AccountsServiceImpl.class
})
class AccountBalanceIntegrationTest {

    @Autowired
    private TransactionsService transactionsService;

    @MockitoBean
    private TransactionsRepository transactionsRepository;

    @MockitoBean
    private UsersRepository usersRepository;

    @MockitoBean
    private AccountsRepository accountsRepository;

    @MockitoBean
    private BankAccountMappingsRepository bankAccountMappingsRepository;

    @MockitoBean
    private CategoriesRepository categoriesRepository;

    @MockitoBean
    private ReceiptsRepository receiptsRepository;

    private Users user;
    private Accounts account;
    private Categories incomeCategory;
    private Categories expenseCategory;
    private Transactions incomeTx;
    private Transactions expenseTx;
    private List<Transactions> store;

    @BeforeEach
    void setUp() {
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
                .name("Checking")
                .type(AccountType.BANK)
                .currencyCode("USD")
                .initialBalance(new BigDecimal("1000.00"))
                .currentBalance(new BigDecimal("1300.00"))
                .isActive(true)
                .build();

        incomeCategory = Categories.builder()
                .id(20L)
                .name("Salary")
                .type(CategoryType.INCOME)
                .isDefault(true)
                .build();

        expenseCategory = Categories.builder()
                .id(21L)
                .name("Groceries")
                .type(CategoryType.EXPENSE)
                .isDefault(true)
                .build();

        incomeTx = Transactions.builder()
                .id(101L)
                .user(user)
                .account(account)
                .category(incomeCategory)
                .amount(new BigDecimal("500.00"))
                .currencyCode("USD")
                .transactionDate(LocalDate.of(2026, 11, 20))
                .build();

        expenseTx = Transactions.builder()
                .id(102L)
                .user(user)
                .account(account)
                .category(expenseCategory)
                .amount(new BigDecimal("200.00"))
                .currencyCode("USD")
                .transactionDate(LocalDate.of(2026, 11, 21))
                .build();

        store = new ArrayList<>(List.of(incomeTx, expenseTx));

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findById(10L)).thenReturn(Optional.of(account));
        when(accountsRepository.save(any(Accounts.class))).thenAnswer(inv -> inv.getArgument(0));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(20L)).thenReturn(Optional.of(incomeCategory));
        when(categoriesRepository.findByIdAndDeletedAtIsNull(21L)).thenReturn(Optional.of(expenseCategory));
        when(transactionsRepository.findByIdAndUserIdAndDeletedAtIsNull(anyLong(), anyLong())).thenAnswer(inv -> {
            Long id = inv.getArgument(0);
            Long userId = inv.getArgument(1);
            return store.stream()
                    .filter(t -> t.getId().equals(id)
                            && t.getUser().getId().equals(userId)
                            && t.getDeletedAt() == null)
                    .findFirst();
        });
        when(transactionsRepository.saveAndFlush(any(Transactions.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(anyLong(), any(CategoryType.class)))
                .thenAnswer(inv -> {
                    Long accId = inv.getArgument(0);
                    CategoryType type = inv.getArgument(1);
                    return store.stream()
                            .filter(t -> t.getAccount().getId().equals(accId)
                                    && t.getDeletedAt() == null
                                    && t.getCategory().getType() == type)
                            .map(Transactions::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                });
    }

    @Test
    void updateTransaction_whenAmountChanges_recalculatesAccountCurrentBalance() {
        UpdateTransactionRequest request = UpdateTransactionRequest.builder()
                .categoryId(21L)
                .amount(new BigDecimal("350.00"))
                .build();

        transactionsService.updateTransaction("alice", 102L, request);

        // 1000.00 + 500.00 - 350.00 = 1150.00
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("1150.00");
    }

    @Test
    void updateTransaction_whenCategoryFlipsExpenseToIncome_recalculatesAccountCurrentBalance() {
        UpdateTransactionRequest request = UpdateTransactionRequest.builder()
                .categoryId(20L)
                .amount(new BigDecimal("200.00"))
                .build();

        transactionsService.updateTransaction("alice", 102L, request);

        // 1000.00 + (500.00 + 200.00) - 0 = 1700.00
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("1700.00");
    }

    @Test
    void deleteTransaction_whenSoftDeleted_excludesDeletedTransactionFromCurrentBalance() {
        transactionsService.deleteTransaction("alice", 101L);

        assertThat(incomeTx.getDeletedAt()).isNotNull();
        // 1000.00 + 0 - 200.00 = 800.00
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("800.00");

        assertThatThrownBy(() -> transactionsService.deleteTransaction("alice", 101L))
                .isInstanceOf(TransactionNotFoundException.class);
        assertThat(account.getCurrentBalance()).isEqualByComparingTo("800.00");
    }
}
