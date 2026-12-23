package com.khanhpham.financetracker.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "app.jwt.cookie")
@Getter
@Setter
public class AuthCookieProperties {

    private String name = "refresh_token";
    private String path = "/api/v1/auth";
    private String domain = "";
    private boolean secure = false;
    private String sameSite = "Lax";
    private long maxAgeSeconds = 604800L;
}
