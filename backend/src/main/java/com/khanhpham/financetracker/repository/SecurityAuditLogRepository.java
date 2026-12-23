package com.khanhpham.financetracker.repository;

import com.khanhpham.financetracker.model.SecurityAuditLog;
import com.khanhpham.financetracker.model.enums.SecurityAuditEventType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SecurityAuditLogRepository extends JpaRepository<SecurityAuditLog, Long> {

    @Query("""
            SELECT l FROM SecurityAuditLog l
            WHERE (:userId IS NULL OR l.userId = :userId)
              AND (:eventType IS NULL OR l.eventType = :eventType)
            ORDER BY l.createdAt DESC, l.id DESC
            """)
    Page<SecurityAuditLog> findFiltered(
            @Param("userId") Long userId,
            @Param("eventType") SecurityAuditEventType eventType,
            Pageable pageable
    );
}
