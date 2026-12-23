package com.khanhpham.financetracker.controller;

import com.khanhpham.financetracker.dto.response.AccountResponse;
import com.khanhpham.financetracker.dto.response.SecurityAuditLogResponse;
import com.khanhpham.financetracker.dto.response.UserResponse;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import com.khanhpham.financetracker.service.AdminService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;

    @Autowired
    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/users")
    public ResponseEntity<List<UserResponse>> getAllUsers() {
        List<UserResponse> users = adminService.getAllUsers();
        return ResponseEntity.ok(users);
    }

    @GetMapping("/accounts")
    public ResponseEntity<List<AccountResponse>> getAllAccounts(
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false, defaultValue = "false") Boolean includeDeleted) {
        List<AccountResponse> accounts = adminService.getAllAccounts(userId, includeDeleted);
        return ResponseEntity.ok(accounts);
    }

    @PutMapping("/users/{id}/disable")
    public ResponseEntity<Void> disableUser(@PathVariable long id) {
        adminService.disableUser(id);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/users/{id}/enable")
    public ResponseEntity<Void> enableUser(@PathVariable long id) {
        adminService.enableUser(id);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/users/{id}/unlock")
    public ResponseEntity<Void> unlockUser(@PathVariable long id) {
        adminService.unlockUser(id);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<Page<SecurityAuditLogResponse>> getAuditLogs(
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) SecurityAuditEventType eventType,
            @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(adminService.getAuditLogs(userId, eventType, pageable));
    }

    @DeleteMapping("/users/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable long id) {
        adminService.deleteUser(id);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/users/{id}/restore")
    public ResponseEntity<Void> restoreUser(@PathVariable long id) {
        adminService.restoreUser(id);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/accounts/{id}/restore")
    public ResponseEntity<Void> restoreAccount(@PathVariable long id) {
        adminService.restoreAccount(id);
        return ResponseEntity.ok().build();
    }
}
