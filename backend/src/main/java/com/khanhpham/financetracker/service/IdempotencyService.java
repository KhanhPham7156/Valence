package com.khanhpham.financetracker.service;

public interface IdempotencyService {

    enum Action {
        PROCEED,
        REPLAY,
        IN_PROGRESS,
        PAYLOAD_MISMATCH
    }

    record IdempotencyDecision(
            Action action,
            Integer responseStatus,
            String responseContentType,
            String responseBody
    ) {
        public static IdempotencyDecision proceed() {
            return new IdempotencyDecision(Action.PROCEED, null, null, null);
        }

        public static IdempotencyDecision replay(int status, String contentType, String body) {
            return new IdempotencyDecision(Action.REPLAY, status, contentType, body);
        }

        public static IdempotencyDecision inProgress() {
            return new IdempotencyDecision(Action.IN_PROGRESS, null, null, null);
        }

        public static IdempotencyDecision payloadMismatch() {
            return new IdempotencyDecision(Action.PAYLOAD_MISMATCH, null, null, null);
        }
    }

    IdempotencyDecision begin(
            String userScope,
            String idempotencyKey,
            String httpMethod,
            String requestPath,
            String requestHash
    );

    void complete(
            String userScope,
            String idempotencyKey,
            int responseStatus,
            String responseContentType,
            String responseBody
    );

    void release(String userScope, String idempotencyKey);

    int cleanupExpiredKeys();
}
