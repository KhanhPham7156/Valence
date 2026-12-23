package com.khanhpham.financetracker.repository;

import com.khanhpham.financetracker.model.UserVerificationToken;
import com.khanhpham.financetracker.model.enums.VerificationTokenType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserVerificationTokenRepository extends JpaRepository<UserVerificationToken, Long> {

    Optional<UserVerificationToken> findByTokenHashAndTokenType(String tokenHash, VerificationTokenType tokenType);

    void deleteByUserIdAndTokenType(Long userId, VerificationTokenType tokenType);
}
