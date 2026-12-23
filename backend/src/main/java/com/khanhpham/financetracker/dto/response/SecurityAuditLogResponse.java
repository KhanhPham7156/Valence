package com.khanhpham.financetracker.dto.response;

import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SecurityAuditLogResponse {
    private Long id;
    private Long userId;
    private Long actorUserId;
    private SecurityAuditEventType eventType;
    private String ipAddress;
    private String userAgent;
    private String details;
    private LocalDateTime createdAt;
}
