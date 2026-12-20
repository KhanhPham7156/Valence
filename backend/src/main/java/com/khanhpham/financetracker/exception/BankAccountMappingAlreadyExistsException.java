package com.khanhpham.financetracker.exception;

public class BankAccountMappingAlreadyExistsException extends RuntimeException {
    public BankAccountMappingAlreadyExistsException(String message) {
        super(message);
    }
}
