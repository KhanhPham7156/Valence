package com.khanhpham.financetracker.repository;

import com.khanhpham.financetracker.model.IdempotencyKey;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface IdempotencyKeyRepository extends JpaRepository<IdempotencyKey, Long> {

    Optional<IdempotencyKey> findByUserScopeAndIdempotencyKey(String userScope, String idempotencyKey);

    @Modifying
    @Query("DELETE FROM IdempotencyKey k WHERE k.userScope = :userScope AND k.idempotencyKey = :idempotencyKey")
    int deleteByUserScopeAndIdempotencyKey(
            @Param("userScope") String userScope,
            @Param("idempotencyKey") String idempotencyKey
    );

    @Modifying
    @Query("DELETE FROM IdempotencyKey k WHERE k.expiresAt < :now")
    int deleteExpired(@Param("now") LocalDateTime now);
}
