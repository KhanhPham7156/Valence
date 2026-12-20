package com.khanhpham.financetracker.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;

public record SepayWebhookResponse(
        boolean success,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        String message
) {
    public SepayWebhookResponse(boolean success) {
        this(success, null);
    }

    public static SepayWebhookResponse ok() {
        return new SepayWebhookResponse(true, null);
    }

    public static SepayWebhookResponse error(String message) {
        return new SepayWebhookResponse(false, message);
    }
}
