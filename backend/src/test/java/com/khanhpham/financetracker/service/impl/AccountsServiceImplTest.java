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
import com.khanhpham.financetracker.model.enums.AccountType;
import com.khanhpham.financetracker.model.enums.BankProvider;
import com.khanhpham.financetracker.model.enums.CategoryType;
import com.khanhpham.financetracker.repository.AccountsRepository;
import com.khanhpham.financetracker.repository.BankAccountMappingsRepository;
import com.khanhpham.financetracker.repository.TransactionsRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AccountsServiceImplTest {

    @Mock
    private AccountsRepository accountsRepository;

    @Mock
    private UsersRepository usersRepository;

    @Mock
    private TransactionsRepository transactionsRepository;

    @Mock
    private BankAccountMappingsRepository bankAccountMappingsRepository;

    @InjectMocks
    private AccountsServiceImpl accountsService;

    private Users user;
    private Accounts existingAccount;

    @BeforeEach
    void setUp() {
        user = Users.builder()
                .id(1L)
                .username("alice")
                .email("alice@example.com")
                .isActive(true)
                .build();

        existingAccount = Accounts.builder()
                .id(10L)
                .user(user)
                .name("Main Wallet")
                .type(AccountType.CASH)
                .currencyCode("VND")
                .initialBalance(new BigDecimal("1000000.00"))
                .currentBalance(new BigDecimal("1250000.00"))
                .icon("wallet")
                .color("#00FF00")
                .isActive(true)
                .build();
    }

    // ==================== createAccount ====================

    @Test
    void createAccount_whenValidWithCustomCurrency_trimsNameUppercasesCurrencyAndSetsCurrentBalance() {
        CreateAccountRequest request = CreateAccountRequest.builder()
                .name("  Vietcombank  ")
                .type(AccountType.BANK)
                .currencyCode("usd")
                .initialBalance(new BigDecimal("500.50"))
                .icon("bank")
                .color("#1E88E5")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(1L, "Vietcombank"))
                .thenReturn(false);
        when(accountsRepository.save(any(Accounts.class))).thenAnswer(inv -> {
            Accounts acc = inv.getArgument(0);
            acc.setId(20L);
            return acc;
        });

        AccountResponse response = accountsService.createAccount("alice", request);

        ArgumentCaptor<Accounts> captor = ArgumentCaptor.forClass(Accounts.class);
        verify(accountsRepository).save(captor.capture());
        Accounts saved = captor.getValue();
        assertThat(saved.getName()).isEqualTo("Vietcombank");
        assertThat(saved.getCurrencyCode()).isEqualTo("USD");
        assertThat(saved.getInitialBalance()).isEqualByComparingTo("500.50");
        assertThat(saved.getCurrentBalance()).isEqualByComparingTo("500.50");
        assertThat(saved.getIsActive()).isTrue();

        assertThat(response.getId()).isEqualTo(20L);
        assertThat(response.getUserId()).isEqualTo(1L);
        assertThat(response.getType()).isEqualTo(AccountType.BANK);
        assertThat(response.getCurrentBalance()).isEqualByComparingTo("500.50");
    }

    @Test
    void createAccount_whenCurrencyNullOrBlank_defaultsToVnd() {
        CreateAccountRequest request = CreateAccountRequest.builder()
                .name("MoMo")
                .type(AccountType.E_WALLET)
                .currencyCode("   ")
                .initialBalance(BigDecimal.ZERO)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(1L, "MoMo")).thenReturn(false);
        when(accountsRepository.save(any(Accounts.class))).thenAnswer(inv -> {
            Accounts acc = inv.getArgument(0);
            acc.setId(21L);
            return acc;
        });

        AccountResponse response = accountsService.createAccount("alice", request);

        assertThat(response.getCurrencyCode()).isEqualTo("VND");
    }

    @Test
    void createAccount_whenDuplicateName_throwsAccountAlreadyExistsException() {
        CreateAccountRequest request = CreateAccountRequest.builder()
                .name("Main Wallet")
                .type(AccountType.CASH)
                .initialBalance(BigDecimal.ZERO)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(1L, "Main Wallet"))
                .thenReturn(true);

        assertThatThrownBy(() -> accountsService.createAccount("alice", request))
                .isInstanceOf(AccountAlreadyExistsException.class)
                .hasMessage("Account with name 'Main Wallet' already exists");

        verify(accountsRepository, never()).save(any());
    }

    @Test
    void createAccount_whenUserNotFound_throwsUsernameNotFoundException() {
        CreateAccountRequest request = CreateAccountRequest.builder()
                .name("Cash")
                .type(AccountType.CASH)
                .initialBalance(BigDecimal.ZERO)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountsService.createAccount("missing", request))
                .isInstanceOf(UsernameNotFoundException.class);

        verifyNoInteractions(accountsRepository);
    }

    // ==================== getAllAccounts ====================

    @Test
    void getAllAccounts_whenUserExists_returnsAccountList() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByUserIdAndDeletedAtIsNull(1L)).thenReturn(List.of(existingAccount));

        List<AccountResponse> result = accountsService.getAllAccounts("alice");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getId()).isEqualTo(10L);
        assertThat(result.get(0).getName()).isEqualTo("Main Wallet");
        assertThat(result.get(0).getCurrentBalance()).isEqualByComparingTo("1250000.00");
    }

    @Test
    void getAllAccounts_whenUserNotFound_throwsUsernameNotFoundException() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountsService.getAllAccounts("missing"))
                .isInstanceOf(UsernameNotFoundException.class);
    }

    // ==================== getAccountById ====================

    @Test
    void getAccountById_whenOwnedByUser_returnsAccountResponse() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(existingAccount));

        AccountResponse response = accountsService.getAccountById("alice", 10L);

        assertThat(response.getId()).isEqualTo(10L);
        assertThat(response.getName()).isEqualTo("Main Wallet");
    }

    @Test
    void getAccountById_whenNotFoundOrOwnedByAnotherUser_throwsAccountNotFoundException() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(99L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountsService.getAccountById("alice", 99L))
                .isInstanceOf(AccountNotFoundException.class)
                .hasMessage("Account not found with id: 99");
    }

    // ==================== updateAccount ====================

    @Test
    void updateAccount_whenValid_updatesProvidedFieldsAndSaves() {
        UpdateAccountRequest request = UpdateAccountRequest.builder()
                .name("  Credit Card  ")
                .type(AccountType.CREDIT_CARD)
                .currencyCode("eur")
                .icon("card")
                .color("#FF0000")
                .isActive(false)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(existingAccount));
        when(accountsRepository.existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(1L, "Credit Card"))
                .thenReturn(false);
        when(accountsRepository.save(any(Accounts.class))).thenAnswer(inv -> inv.getArgument(0));

        AccountResponse response = accountsService.updateAccount("alice", 10L, request);

        assertThat(response.getName()).isEqualTo("Credit Card");
        assertThat(response.getType()).isEqualTo(AccountType.CREDIT_CARD);
        assertThat(response.getCurrencyCode()).isEqualTo("EUR");
        assertThat(response.getIcon()).isEqualTo("card");
        assertThat(response.getColor()).isEqualTo("#FF0000");
        assertThat(response.getIsActive()).isFalse();
        verify(accountsRepository).save(existingAccount);
    }

    @Test
    void updateAccount_whenSameNameCaseInsensitive_skipsDuplicateCheck() {
        UpdateAccountRequest request = UpdateAccountRequest.builder()
                .name("main wallet")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(existingAccount));
        when(accountsRepository.save(any(Accounts.class))).thenAnswer(inv -> inv.getArgument(0));

        AccountResponse response = accountsService.updateAccount("alice", 10L, request);

        assertThat(response.getName()).isEqualTo("Main Wallet");
        verify(accountsRepository, never()).existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(any(), any());
    }

    @Test
    void updateAccount_whenNewNameAlreadyExists_throwsAccountAlreadyExistsException() {
        UpdateAccountRequest request = UpdateAccountRequest.builder()
                .name("Savings")
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(existingAccount));
        when(accountsRepository.existsByUserIdAndNameIgnoreCaseAndDeletedAtIsNull(1L, "Savings")).thenReturn(true);

        assertThatThrownBy(() -> accountsService.updateAccount("alice", 10L, request))
                .isInstanceOf(AccountAlreadyExistsException.class)
                .hasMessage("Account with name 'Savings' already exists");

        verify(accountsRepository, never()).save(any());
    }

    @Test
    void updateAccount_whenAccountNotFoundOrOtherUser_throwsAccountNotFoundException() {
        UpdateAccountRequest request = UpdateAccountRequest.builder().name("New").build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(999L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountsService.updateAccount("alice", 999L, request))
                .isInstanceOf(AccountNotFoundException.class);

        verify(accountsRepository, never()).save(any());
    }

    // ==================== deleteAccount ====================

    @Test
    void deleteAccount_whenOwnedByUser_softDeletesAndDeactivates() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(existingAccount));

        accountsService.deleteAccount("alice", 10L);

        assertThat(existingAccount.getDeletedAt()).isNotNull();
        assertThat(existingAccount.getIsActive()).isFalse();
        verify(accountsRepository).save(existingAccount);
        verify(bankAccountMappingsRepository, never()).saveAll(any());
    }

    @Test
    void deleteAccount_whenActiveBankMappingsExist_softDeletesMappingsWithSameTimestamp() {
        BankAccountMappings activeMapping = BankAccountMappings.builder()
                .id(55L)
                .user(user)
                .account(existingAccount)
                .provider(BankProvider.SEPAY)
                .accountNumber("0123456789")
                .autoSyncEnabled(true)
                .build();

        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(10L, 1L)).thenReturn(Optional.of(existingAccount));
        when(bankAccountMappingsRepository.findByAccountIdAndDeletedAtIsNull(10L))
                .thenReturn(List.of(activeMapping));

        accountsService.deleteAccount("alice", 10L);

        assertThat(existingAccount.getDeletedAt()).isNotNull();
        assertThat(existingAccount.getIsActive()).isFalse();
        assertThat(activeMapping.getDeletedAt()).isEqualTo(existingAccount.getDeletedAt());
        verify(accountsRepository).save(existingAccount);
        verify(bankAccountMappingsRepository).saveAll(List.of(activeMapping));
    }

    @Test
    void deleteAccount_whenNotFoundOrOtherUser_throwsAccountNotFoundException() {
        when(usersRepository.findByUsernameAndDeletedAtIsNull("alice")).thenReturn(Optional.of(user));
        when(accountsRepository.findByIdAndUserIdAndDeletedAtIsNull(999L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> accountsService.deleteAccount("alice", 999L))
                .isInstanceOf(AccountNotFoundException.class);

        verify(accountsRepository, never()).save(any());
        verifyNoInteractions(bankAccountMappingsRepository);
    }

    // ==================== updateAccountBalance ====================

    @Test
    void updateAccountBalance_whenAccountExists_recalculatesBalanceWithBigDecimal() {
        when(accountsRepository.findById(10L)).thenReturn(Optional.of(existingAccount));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.INCOME))
                .thenReturn(new BigDecimal("500000.25"));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.EXPENSE))
                .thenReturn(new BigDecimal("150000.10"));

        accountsService.updateAccountBalance(10L);

        assertThat(existingAccount.getCurrentBalance()).isEqualByComparingTo("1350000.15");
        verify(accountsRepository).save(existingAccount);
    }

    @Test
    void updateAccountBalance_whenSumsAreNull_defaultsToZero() {
        when(accountsRepository.findById(10L)).thenReturn(Optional.of(existingAccount));
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.INCOME)).thenReturn(null);
        when(transactionsRepository.sumAmountByAccountIdAndCategoryType(10L, CategoryType.EXPENSE)).thenReturn(null);

        accountsService.updateAccountBalance(10L);

        assertThat(existingAccount.getCurrentBalance()).isEqualByComparingTo("1000000.00");
        verify(accountsRepository).save(existingAccount);
    }

    @Test
    void updateAccountBalance_whenAccountNotFound_doesNothing() {
        when(accountsRepository.findById(999L)).thenReturn(Optional.empty());

        accountsService.updateAccountBalance(999L);

        verifyNoInteractions(transactionsRepository);
        verify(accountsRepository, never()).save(any());
    }
}
