package com.khanhpham.financetracker.service;

import com.khanhpham.financetracker.dto.response.SepayWebhookResponse;

public interface SepayWebhookService {
    SepayWebhookResponse processWebhook(
            byte[] rawBody,
            String signatureHeader,
            String timestampHeader,
            String authorizationHeader
    );
}
