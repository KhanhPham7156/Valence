package com.khanhpham.financetracker.service;

import com.khanhpham.financetracker.dto.response.SecurityAuditLogResponse;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SecurityAuditService {
    void recordEvent(
            Long userId,
            Long actorUserId,
            SecurityAuditEventType eventType,
            String ipAddress,
            String userAgent,
            String details
    );

    Page<SecurityAuditLogResponse> getAuditLogs(Long userId, SecurityAuditEventType eventType, Pageable pageable);
}
