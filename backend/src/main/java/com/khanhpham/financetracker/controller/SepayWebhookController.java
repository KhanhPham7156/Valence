package com.khanhpham.financetracker.controller;

import com.khanhpham.financetracker.dto.response.SepayWebhookResponse;
import com.khanhpham.financetracker.exception.SepayNotConfiguredException;
import com.khanhpham.financetracker.exception.SepayWebhookAuthException;
import com.khanhpham.financetracker.service.SepayWebhookService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RestController
@RequestMapping("/api/v1/webhooks/sepay")
@RequiredArgsConstructor
public class SepayWebhookController {

    private final SepayWebhookService sepayWebhookService;

    @PostMapping(consumes = MediaType.ALL_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<SepayWebhookResponse> handleWebhook(
            @RequestBody(required = false) byte[] rawBody,
            @RequestHeader(value = "X-SePay-Signature", required = false) String signature,
            @RequestHeader(value = "X-SePay-Timestamp", required = false) String timestamp,
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        return ResponseEntity.ok(sepayWebhookService.processWebhook(rawBody, signature, timestamp, authorization));
    }

    @ExceptionHandler(SepayNotConfiguredException.class)
    public ResponseEntity<SepayWebhookResponse> handleNotConfigured(SepayNotConfiguredException ex) {
        log.warn("SePay webhook rejected: {}", ex.getMessage());
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(SepayWebhookResponse.error(ex.getMessage()));
    }

    @ExceptionHandler(SepayWebhookAuthException.class)
    public ResponseEntity<SepayWebhookResponse> handleAuthFailure(SepayWebhookAuthException ex) {
        log.warn("SePay webhook auth failed: {}", ex.getMessage());
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(SepayWebhookResponse.error(ex.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<SepayWebhookResponse> handleMalformedPayload(IllegalArgumentException ex) {
        log.warn("SePay webhook payload invalid: {}", ex.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(SepayWebhookResponse.error(ex.getMessage()));
    }
}
