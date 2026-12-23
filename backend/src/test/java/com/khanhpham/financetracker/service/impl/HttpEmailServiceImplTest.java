package com.khanhpham.financetracker.service.impl;

import com.khanhpham.financetracker.config.EmailProperties;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class HttpEmailServiceImplTest {

    @Test
    void sendEmailVerification_whenResendConfigured_postsToResendApi() {
        EmailProperties props = new EmailProperties();
        props.setProvider("resend");
        props.setResendApiKey("re_test_key_123");
        props.setResendBaseUrl("https://api.resend.com");
        props.setFrom("Valence <no-reply@valenceapp.dev>");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo("https://api.resend.com/emails"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer re_test_key_123"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andRespond(withSuccess("{\"id\":\"email_123\"}", MediaType.APPLICATION_JSON));

        HttpEmailServiceImpl service = new HttpEmailServiceImpl(props, builder.build());
        service.sendEmailVerification("alice@example.com", "Alice", "https://valenceapp.dev/verify-email?token=abc");

        server.verify();
    }

    @Test
    void sendPasswordReset_whenNoopMode_doesNotCallExternalHttp() {
        EmailProperties props = new EmailProperties();
        props.setProvider("noop");

        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        HttpEmailServiceImpl service = new HttpEmailServiceImpl(props, builder.build());
        service.sendPasswordReset("alice@example.com", "Alice", "https://valenceapp.dev/reset-password?token=xyz");

        server.verify();
    }
}
