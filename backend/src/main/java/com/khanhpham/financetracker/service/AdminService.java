package com.khanhpham.financetracker.service;

import com.khanhpham.financetracker.dto.response.AccountResponse;
import com.khanhpham.financetracker.dto.response.SecurityAuditLogResponse;
import com.khanhpham.financetracker.dto.response.UserResponse;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface AdminService {
    List<UserResponse> getAllUsers();
    void disableUser(long id);
    void enableUser(long id);
    void unlockUser(long id);
    void deleteUser(long id);
    void restoreUser(long id);
    void restoreAccount(long id);
    List<AccountResponse> getAllAccounts(Long userId, Boolean includeDeleted);
    Page<SecurityAuditLogResponse> getAuditLogs(Long userId, SecurityAuditEventType eventType, Pageable pageable);
}
