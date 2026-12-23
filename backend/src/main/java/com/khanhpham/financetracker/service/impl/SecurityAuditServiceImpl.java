package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.dto.response.SecurityAuditLogResponse;
import com.khanhpham.financetracker.model.SecurityAuditLog;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import com.khanhpham.financetracker.repository.SecurityAuditLogRepository;
import com.khanhpham.financetracker.service.SecurityAuditService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class SecurityAuditServiceImpl implements SecurityAuditService {

    private final SecurityAuditLogRepository securityAuditLogRepository;

    @Override
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordEvent(
            Long userId,
            Long actorUserId,
            SecurityAuditEventType eventType,
            String ipAddress,
            String userAgent,
            String details
    ) {
        try {
            SecurityAuditLog entry = SecurityAuditLog.builder()
                    .userId(userId)
                    .actorUserId(actorUserId)
                    .eventType(eventType)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .details(details)
                    .build();
            securityAuditLogRepository.save(entry);
        } catch (Exception ex) {
            log.warn("Failed to persist security audit event {}: {}", eventType, ex.getMessage());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SecurityAuditLogResponse> getAuditLogs(Long userId, SecurityAuditEventType eventType, Pageable pageable) {
        return securityAuditLogRepository.findFiltered(userId, eventType, pageable)
                .map(entry -> SecurityAuditLogResponse.builder()
                        .id(entry.getId())
                        .userId(entry.getUserId())
                        .actorUserId(entry.getActorUserId())
                        .eventType(entry.getEventType())
                        .ipAddress(entry.getIpAddress())
                        .userAgent(entry.getUserAgent())
                        .details(entry.getDetails())
                        .createdAt(entry.getCreatedAt())
                        .build());
    }
}
