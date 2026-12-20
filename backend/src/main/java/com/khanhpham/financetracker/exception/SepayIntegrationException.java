package com.khanhpham.financetracker.exception;

public class SepayIntegrationException extends RuntimeException {
    public SepayIntegrationException(String message) {
        super(message);
    }

    public SepayIntegrationException(String message, Throwable cause) {
        super(message, cause);
    }
}
