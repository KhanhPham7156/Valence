package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.IdempotencyProperties;
import com.khanhpham.financetracker.model.IdempotencyKey;
import com.khanhpham.financetracker.model.enums.IdempotencyStatus;
import com.khanhpham.financetracker.repository.IdempotencyKeyRepository;
import com.khanhpham.financetracker.service.IdempotencyService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Objects;
import java.util.Optional;

@Slf4j
@Service
public class IdempotencyServiceImpl implements IdempotencyService {

    private final IdempotencyKeyRepository idempotencyKeyRepository;
    private final IdempotencyProperties properties;
    private final TransactionTemplate requiresNewTransactionTemplate;
    private final Clock clock;

    @Autowired
    public IdempotencyServiceImpl(
            IdempotencyKeyRepository idempotencyKeyRepository,
            IdempotencyProperties properties,
            PlatformTransactionManager transactionManager
    ) {
        this(idempotencyKeyRepository, properties, transactionManager, Clock.systemUTC());
    }

    IdempotencyServiceImpl(
            IdempotencyKeyRepository idempotencyKeyRepository,
            IdempotencyProperties properties,
            PlatformTransactionManager transactionManager,
            Clock clock
    ) {
        this.idempotencyKeyRepository = idempotencyKeyRepository;
        this.properties = properties;
        this.requiresNewTransactionTemplate = new TransactionTemplate(transactionManager);
        this.requiresNewTransactionTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.clock = clock;
    }

    @Override
    public IdempotencyDecision begin(
            String userScope,
            String idempotencyKey,
            String httpMethod,
            String requestPath,
            String requestHash
    ) {
        LocalDateTime now = LocalDateTime.now(clock);
        if (tryInsertInProgress(userScope, idempotencyKey, httpMethod, requestPath, requestHash, now)) {
            return IdempotencyDecision.proceed();
        }

        Optional<IdempotencyKey> existingOpt = requiresNewTransactionTemplate.execute(
                status -> idempotencyKeyRepository.findByUserScopeAndIdempotencyKey(userScope, idempotencyKey)
        );
        if (existingOpt == null || existingOpt.isEmpty()) {
            return tryInsertInProgress(userScope, idempotencyKey, httpMethod, requestPath, requestHash, now)
                    ? IdempotencyDecision.proceed()
                    : IdempotencyDecision.inProgress();
        }

        IdempotencyKey existing = existingOpt.get();

        if (isExpired(existing, now)) {
            release(userScope, idempotencyKey);
            return tryInsertInProgress(userScope, idempotencyKey, httpMethod, requestPath, requestHash, now)
                    ? IdempotencyDecision.proceed()
                    : IdempotencyDecision.inProgress();
        }

        if (!Objects.equals(existing.getRequestHash(), requestHash)) {
            log.warn("Idempotency-Key payload mismatch for userScope='{}' key='{}'", userScope, idempotencyKey);
            return IdempotencyDecision.payloadMismatch();
        }

        if (existing.getStatus() == IdempotencyStatus.COMPLETED) {
            int status = existing.getResponseStatus() != null ? existing.getResponseStatus() : 200;
            return IdempotencyDecision.replay(status, existing.getResponseContentType(), existing.getResponseBody());
        }

        if (isStaleLock(existing, now)) {
            log.warn("Reclaiming stale IN_PROGRESS Idempotency-Key for userScope='{}' key='{}'", userScope, idempotencyKey);
            release(userScope, idempotencyKey);
            return tryInsertInProgress(userScope, idempotencyKey, httpMethod, requestPath, requestHash, now)
                    ? IdempotencyDecision.proceed()
                    : IdempotencyDecision.inProgress();
        }

        return IdempotencyDecision.inProgress();
    }

    @Override
    public void complete(
            String userScope,
            String idempotencyKey,
            int responseStatus,
            String responseContentType,
            String responseBody
    ) {
        if (responseBody != null
                && responseBody.getBytes(StandardCharsets.UTF_8).length > properties.getMaxResponseBodyBytes()) {
            log.warn("Response body for Idempotency-Key '{}' exceeds maxResponseBodyBytes ({}); releasing lock",
                    idempotencyKey, properties.getMaxResponseBodyBytes());
            release(userScope, idempotencyKey);
            return;
        }

        LocalDateTime now = LocalDateTime.now(clock);
        requiresNewTransactionTemplate.executeWithoutResult(status ->
                idempotencyKeyRepository.findByUserScopeAndIdempotencyKey(userScope, idempotencyKey)
                        .ifPresent(record -> {
                            record.setStatus(IdempotencyStatus.COMPLETED);
                            record.setResponseStatus(responseStatus);
                            record.setResponseContentType(responseContentType);
                            record.setResponseBody(responseBody);
                            record.setUpdatedAt(now);
                            idempotencyKeyRepository.save(record);
                        })
        );
    }

    @Override
    public void release(String userScope, String idempotencyKey) {
        requiresNewTransactionTemplate.executeWithoutResult(status ->
                idempotencyKeyRepository.deleteByUserScopeAndIdempotencyKey(userScope, idempotencyKey)
        );
    }

    @Override
    public int cleanupExpiredKeys() {
        LocalDateTime now = LocalDateTime.now(clock);
        Integer deleted = requiresNewTransactionTemplate.execute(
                status -> idempotencyKeyRepository.deleteExpired(now)
        );
        return deleted != null ? deleted : 0;
    }

    private boolean tryInsertInProgress(
            String userScope,
            String idempotencyKey,
            String httpMethod,
            String requestPath,
            String requestHash,
            LocalDateTime now
    ) {
        IdempotencyKey record = IdempotencyKey.builder()
                .userScope(userScope)
                .idempotencyKey(idempotencyKey)
                .httpMethod(httpMethod)
                .requestPath(requestPath)
                .requestHash(requestHash)
                .status(IdempotencyStatus.IN_PROGRESS)
                .createdAt(now)
                .updatedAt(now)
                .expiresAt(now.plusHours(properties.getTtlHours()))
                .build();

        try {
            Boolean inserted = requiresNewTransactionTemplate.execute(status -> {
                idempotencyKeyRepository.saveAndFlush(record);
                return Boolean.TRUE;
            });
            return Boolean.TRUE.equals(inserted);
        } catch (DataIntegrityViolationException ex) {
            return false;
        }
    }

    private boolean isExpired(IdempotencyKey record, LocalDateTime now) {
        return record.getExpiresAt() != null && !record.getExpiresAt().isAfter(now);
    }

    private boolean isStaleLock(IdempotencyKey record, LocalDateTime now) {
        if (record.getUpdatedAt() == null) {
            return true;
        }
        LocalDateTime staleCutoff = now.minusSeconds(properties.getLockTimeoutSeconds());
        return !record.getUpdatedAt().isAfter(staleCutoff);
    }
}
