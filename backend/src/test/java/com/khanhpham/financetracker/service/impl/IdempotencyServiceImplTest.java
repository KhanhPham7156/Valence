package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.IdempotencyProperties;
import com.khanhpham.financetracker.model.IdempotencyKey;
import com.khanhpham.financetracker.model.enums.IdempotencyStatus;
import com.khanhpham.financetracker.repository.IdempotencyKeyRepository;
import com.khanhpham.financetracker.service.IdempotencyService.Action;
import com.khanhpham.financetracker.service.IdempotencyService.IdempotencyDecision;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IdempotencyServiceImplTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-22T12:00:00Z");
    private static final LocalDateTime NOW = LocalDateTime.ofInstant(FIXED_NOW, ZoneOffset.UTC);

    @Mock
    private IdempotencyKeyRepository idempotencyKeyRepository;

    @Mock
    private PlatformTransactionManager transactionManager;

    private IdempotencyProperties properties;
    private IdempotencyServiceImpl service;

    @BeforeEach
    void setUp() {
        properties = new IdempotencyProperties();
        properties.setTtlHours(24);
        properties.setLockTimeoutSeconds(60);
        properties.setMaxResponseBodyBytes(1024);

        lenient().when(transactionManager.getTransaction(any(TransactionDefinition.class)))
                .thenAnswer(inv -> new SimpleTransactionStatus());

        Clock fixedClock = Clock.fixed(FIXED_NOW, ZoneOffset.UTC);
        service = new IdempotencyServiceImpl(idempotencyKeyRepository, properties, transactionManager, fixedClock);
    }

    @Test
    void begin_newKey_persistsInProgressAndReturnsProceed() {
        when(idempotencyKeyRepository.saveAndFlush(any(IdempotencyKey.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        IdempotencyDecision decision = service.begin("alice", "key-1", "POST", "/api/v1/transactions", "hash-abc");

        assertThat(decision.action()).isEqualTo(Action.PROCEED);

        ArgumentCaptor<IdempotencyKey> captor = ArgumentCaptor.forClass(IdempotencyKey.class);
        verify(idempotencyKeyRepository).saveAndFlush(captor.capture());
        IdempotencyKey saved = captor.getValue();
        assertThat(saved.getUserScope()).isEqualTo("alice");
        assertThat(saved.getIdempotencyKey()).isEqualTo("key-1");
        assertThat(saved.getHttpMethod()).isEqualTo("POST");
        assertThat(saved.getRequestPath()).isEqualTo("/api/v1/transactions");
        assertThat(saved.getRequestHash()).isEqualTo("hash-abc");
        assertThat(saved.getStatus()).isEqualTo(IdempotencyStatus.IN_PROGRESS);
        assertThat(saved.getCreatedAt()).isEqualTo(NOW);
        assertThat(saved.getUpdatedAt()).isEqualTo(NOW);
        assertThat(saved.getExpiresAt()).isEqualTo(NOW.plusHours(24));
    }

    @Test
    void begin_completedKeyWithSameHash_returnsReplay() {
        IdempotencyKey existing = IdempotencyKey.builder()
                .id(1L)
                .userScope("alice")
                .idempotencyKey("key-1")
                .requestHash("hash-abc")
                .status(IdempotencyStatus.COMPLETED)
                .responseStatus(201)
                .responseContentType("application/json")
                .responseBody("{\"id\":42}")
                .createdAt(NOW.minusMinutes(5))
                .updatedAt(NOW.minusMinutes(5))
                .expiresAt(NOW.plusHours(23))
                .build();

        when(idempotencyKeyRepository.saveAndFlush(any(IdempotencyKey.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate"));
        when(idempotencyKeyRepository.findByUserScopeAndIdempotencyKey("alice", "key-1"))
                .thenReturn(Optional.of(existing));

        IdempotencyDecision decision = service.begin("alice", "key-1", "POST", "/api/v1/transactions", "hash-abc");

        assertThat(decision.action()).isEqualTo(Action.REPLAY);
        assertThat(decision.responseStatus()).isEqualTo(201);
        assertThat(decision.responseContentType()).isEqualTo("application/json");
        assertThat(decision.responseBody()).isEqualTo("{\"id\":42}");
    }

    @Test
    void begin_existingKeyWithDifferentHash_returnsPayloadMismatch() {
        IdempotencyKey existing = IdempotencyKey.builder()
                .id(1L)
                .userScope("alice")
                .idempotencyKey("key-1")
                .requestHash("hash-original")
                .status(IdempotencyStatus.COMPLETED)
                .responseStatus(201)
                .createdAt(NOW.minusMinutes(5))
                .updatedAt(NOW.minusMinutes(5))
                .expiresAt(NOW.plusHours(23))
                .build();

        when(idempotencyKeyRepository.saveAndFlush(any(IdempotencyKey.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate"));
        when(idempotencyKeyRepository.findByUserScopeAndIdempotencyKey("alice", "key-1"))
                .thenReturn(Optional.of(existing));

        IdempotencyDecision decision = service.begin("alice", "key-1", "POST", "/api/v1/transactions", "hash-different");

        assertThat(decision.action()).isEqualTo(Action.PAYLOAD_MISMATCH);
    }

    @Test
    void begin_activeInProgressKey_returnsInProgress() {
        IdempotencyKey existing = IdempotencyKey.builder()
                .id(1L)
                .userScope("alice")
                .idempotencyKey("key-1")
                .requestHash("hash-abc")
                .status(IdempotencyStatus.IN_PROGRESS)
                .createdAt(NOW.minusSeconds(10))
                .updatedAt(NOW.minusSeconds(10))
                .expiresAt(NOW.plusHours(24))
                .build();

        when(idempotencyKeyRepository.saveAndFlush(any(IdempotencyKey.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate"));
        when(idempotencyKeyRepository.findByUserScopeAndIdempotencyKey("alice", "key-1"))
                .thenReturn(Optional.of(existing));

        IdempotencyDecision decision = service.begin("alice", "key-1", "POST", "/api/v1/transactions", "hash-abc");

        assertThat(decision.action()).isEqualTo(Action.IN_PROGRESS);
    }

    @Test
    void begin_staleInProgressLock_deletesAndReacquiresLock() {
        IdempotencyKey stale = IdempotencyKey.builder()
                .id(1L)
                .userScope("alice")
                .idempotencyKey("key-1")
                .requestHash("hash-abc")
                .status(IdempotencyStatus.IN_PROGRESS)
                .createdAt(NOW.minusSeconds(120))
                .updatedAt(NOW.minusSeconds(120))
                .expiresAt(NOW.plusHours(24))
                .build();

        when(idempotencyKeyRepository.saveAndFlush(any(IdempotencyKey.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate"))
                .thenAnswer(inv -> inv.getArgument(0));
        when(idempotencyKeyRepository.findByUserScopeAndIdempotencyKey("alice", "key-1"))
                .thenReturn(Optional.of(stale));

        IdempotencyDecision decision = service.begin("alice", "key-1", "POST", "/api/v1/transactions", "hash-abc");

        assertThat(decision.action()).isEqualTo(Action.PROCEED);
        verify(idempotencyKeyRepository).deleteByUserScopeAndIdempotencyKey("alice", "key-1");
        verify(idempotencyKeyRepository, times(2)).saveAndFlush(any(IdempotencyKey.class));
    }

    @Test
    void begin_expiredCompletedKey_deletesAndReacquiresLock() {
        IdempotencyKey expired = IdempotencyKey.builder()
                .id(1L)
                .userScope("alice")
                .idempotencyKey("key-1")
                .requestHash("old-hash")
                .status(IdempotencyStatus.COMPLETED)
                .responseStatus(201)
                .createdAt(NOW.minusHours(25))
                .updatedAt(NOW.minusHours(25))
                .expiresAt(NOW.minusHours(1))
                .build();

        when(idempotencyKeyRepository.saveAndFlush(any(IdempotencyKey.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate"))
                .thenAnswer(inv -> inv.getArgument(0));
        when(idempotencyKeyRepository.findByUserScopeAndIdempotencyKey("alice", "key-1"))
                .thenReturn(Optional.of(expired));

        IdempotencyDecision decision = service.begin("alice", "key-1", "POST", "/api/v1/transactions", "new-hash");

        assertThat(decision.action()).isEqualTo(Action.PROCEED);
        verify(idempotencyKeyRepository).deleteByUserScopeAndIdempotencyKey("alice", "key-1");
        verify(idempotencyKeyRepository, times(2)).saveAndFlush(any(IdempotencyKey.class));
    }

    @Test
    void complete_withinMaxSize_marksCompletedAndStoresResponse() {
        IdempotencyKey record = IdempotencyKey.builder()
                .id(1L)
                .userScope("alice")
                .idempotencyKey("key-1")
                .status(IdempotencyStatus.IN_PROGRESS)
                .build();

        when(idempotencyKeyRepository.findByUserScopeAndIdempotencyKey("alice", "key-1"))
                .thenReturn(Optional.of(record));

        service.complete("alice", "key-1", 201, "application/json", "{\"id\":42}");

        assertThat(record.getStatus()).isEqualTo(IdempotencyStatus.COMPLETED);
        assertThat(record.getResponseStatus()).isEqualTo(201);
        assertThat(record.getResponseContentType()).isEqualTo("application/json");
        assertThat(record.getResponseBody()).isEqualTo("{\"id\":42}");
        assertThat(record.getUpdatedAt()).isEqualTo(NOW);
        verify(idempotencyKeyRepository).save(record);
    }

    @Test
    void complete_responseExceedsMaxSize_releasesKeyInsteadOfStoring() {
        String hugeBody = "x".repeat(2048);

        service.complete("alice", "key-1", 200, "application/json", hugeBody);

        verify(idempotencyKeyRepository).deleteByUserScopeAndIdempotencyKey("alice", "key-1");
        verify(idempotencyKeyRepository, never()).save(any());
    }

    @Test
    void release_deletesKey() {
        service.release("alice", "key-1");

        verify(idempotencyKeyRepository).deleteByUserScopeAndIdempotencyKey("alice", "key-1");
    }

    @Test
    void cleanupExpiredKeys_deletesExpiredBeforeNow() {
        when(idempotencyKeyRepository.deleteExpired(NOW)).thenReturn(7);

        int deleted = service.cleanupExpiredKeys();

        assertThat(deleted).isEqualTo(7);
        verify(idempotencyKeyRepository).deleteExpired(NOW);
    }
}
