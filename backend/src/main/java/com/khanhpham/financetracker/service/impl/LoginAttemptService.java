package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.model.Users;
import com.khanhpham.financetracker.repository.UsersRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class LoginAttemptService {

    private final UsersRepository usersRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean recordFailedAttempt(Long userId, int maxFailedAttempts, int lockoutDurationMinutes) {
        Users user = usersRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
        if (user == null) {
            return false;
        }
        int current = user.getFailedLoginAttempts() != null ? user.getFailedLoginAttempts() : 0;
        int next = current + 1;
        user.setFailedLoginAttempts(next);

        boolean lockedNow = false;
        if (next >= maxFailedAttempts) {
            user.setLockedUntil(LocalDateTime.now().plusMinutes(lockoutDurationMinutes));
            lockedNow = true;
        }
        usersRepository.save(user);
        return lockedNow;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void resetAttempts(Long userId) {
        Users user = usersRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
        if (user == null) {
            return;
        }
        if ((user.getFailedLoginAttempts() != null && user.getFailedLoginAttempts() > 0)
                || user.getLockedUntil() != null) {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
            usersRepository.save(user);
        }
    }
}
