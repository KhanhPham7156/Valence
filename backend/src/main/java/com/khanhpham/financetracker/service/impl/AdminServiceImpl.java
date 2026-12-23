package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.CacheConfig;
import com.khanhpham.financetracker.dto.response.AccountResponse;
import com.khanhpham.financetracker.dto.response.SecurityAuditLogResponse;
import com.khanhpham.financetracker.dto.response.UserResponse;
import com.khanhpham.financetracker.exception.AccountNotFoundException;
import com.khanhpham.financetracker.model.Accounts;
import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import com.khanhpham.financetracker.repository.AccountsRepository;
import com.khanhpham.financetracker.repository.RefreshTokensRepository;
import com.khanhpham.financetracker.repository.UsersRepository;
import com.khanhpham.financetracker.service.AdminService;
import com.khanhpham.financetracker.service.SecurityAuditService;
import com.khanhpham.financetracker.util.AccountMapper;
import com.khanhpham.financetracker.util.UserMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class AdminServiceImpl implements AdminService {

    @Autowired
    private UsersRepository usersRepository;

    @Autowired
    private RefreshTokensRepository refreshTokensRepository;

    @Autowired
    private AccountsRepository accountsRepository;

    @Autowired(required = false)
    private SecurityAuditService securityAuditService;
    
    @Override
    @Transactional(readOnly = true)
    public List<UserResponse> getAllUsers() {
        List<Users> users = usersRepository.findByDeletedAtIsNull();
        return users.stream().map(UserMapper::mapToUserResponse).collect(Collectors.toList());
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.USER_DETAILS_CACHE, allEntries = true)
    public void disableUser(long id) {
        Users user = usersRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + id));
        user.setIsActive(false);
        usersRepository.save(user);
        refreshTokensRepository.deleteByUserId(id);
        recordAudit(id, SecurityAuditEventType.ADMIN_USER_DISABLED, "Admin disabled user");
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.USER_DETAILS_CACHE, allEntries = true)
    public void enableUser(long id) {
        Users user = usersRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + id));
        user.setIsActive(true);
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        usersRepository.save(user);
        recordAudit(id, SecurityAuditEventType.ADMIN_USER_ENABLED, "Admin enabled user");
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.USER_DETAILS_CACHE, allEntries = true)
    public void unlockUser(long id) {
        Users user = usersRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + id));
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        usersRepository.save(user);
        recordAudit(id, SecurityAuditEventType.ADMIN_USER_UNLOCKED, "Admin unlocked user");
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.USER_DETAILS_CACHE, allEntries = true)
    public void deleteUser(long id) {
        Users user = usersRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + id));

        user.setDeletedAt(LocalDateTime.now());
        user.setIsActive(false);
        usersRepository.save(user);
        refreshTokensRepository.deleteByUserId(id);
        recordAudit(id, SecurityAuditEventType.ADMIN_USER_DELETED, "Admin soft-deleted user");
    }

    @Override
    @Transactional
    @CacheEvict(cacheNames = CacheConfig.USER_DETAILS_CACHE, allEntries = true)
    public void restoreUser(long id) {
        Users user = usersRepository.findById(id)
                .orElseThrow(() -> new UsernameNotFoundException("User not found with id: " + id));

        user.setDeletedAt(null);
        user.setIsActive(true);
        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        usersRepository.save(user);
        recordAudit(id, SecurityAuditEventType.ADMIN_USER_RESTORED, "Admin restored user");
    }

    @Override
    @Transactional
    public void restoreAccount(long id) {
        Accounts account = accountsRepository.findById(id)
                .orElseThrow(() -> new AccountNotFoundException("Account not found with id: " + id));

        account.setDeletedAt(null);
        account.setIsActive(true);
        accountsRepository.save(account);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountResponse> getAllAccounts(Long userId, Boolean includeDeleted) {
        boolean showDeleted = Boolean.TRUE.equals(includeDeleted);
        List<Accounts> accounts;

        if (userId != null) {
            if (!usersRepository.existsById(userId)) {
                throw new UsernameNotFoundException("User not found with id: " + userId);
            }
            accounts = showDeleted
                    ? accountsRepository.findByUserId(userId)
                    : accountsRepository.findByUserIdAndDeletedAtIsNull(userId);
        } else {
            accounts = showDeleted
                    ? accountsRepository.findAll()
                    : accountsRepository.findByDeletedAtIsNull();
        }

        return accounts.stream()
                .map(AccountMapper::toAccountResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SecurityAuditLogResponse> getAuditLogs(Long userId, SecurityAuditEventType eventType, Pageable pageable) {
        if (securityAuditService == null) {
            return Page.empty(pageable);
        }
        return securityAuditService.getAuditLogs(userId, eventType, pageable);
    }

    private void recordAudit(long targetUserId, SecurityAuditEventType eventType, String details) {
        if (securityAuditService != null) {
            securityAuditService.recordEvent(targetUserId, null, eventType, null, null, details);
        }
    }
}
