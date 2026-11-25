package com.digital_pay.application;

import com.digital_pay.application.dto.PaymentRequest;
import com.digital_pay.application.repository.MerchantRepository;
import com.digital_pay.application.repository.UserRepository;
import com.digital_pay.application.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:payment_integration")
class PaymentIntegrationTests {
    @Autowired PaymentService payments;
    @Autowired UserRepository users;
    @Autowired MerchantRepository merchants;

    @Test
    void concurrentRequestsDebitAReferenceOnlyOnce() throws Exception {
        PaymentRequest request = new PaymentRequest();
        request.setUserId(1L);
        request.setMerchantId(12345L);
        request.setCurrency("USD");
        request.setAmount(new BigDecimal("40.25"));
        String id = payments.generateQRCode(request).getTransactionId();
        var ready = new CountDownLatch(2);
        var start = new CountDownLatch(1);
        Callable<HttpStatus> charge = () -> {
            ready.countDown();
            if (!start.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("Start timed out");
            try {
                payments.processPayment(id);
                return HttpStatus.OK;
            } catch (ResponseStatusException error) {
                return error.getStatus();
            }
        };
        var executor = Executors.newFixedThreadPool(2);
        try {
            var first = executor.submit(charge);
            var second = executor.submit(charge);
            assertTrue(ready.await(5, TimeUnit.SECONDS));
            start.countDown();
            var outcomes = List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS));
            assertTrue(outcomes.containsAll(List.of(HttpStatus.OK, HttpStatus.CONFLICT)));
            assertEquals(new BigDecimal("959.75"), users.findById(1L).orElseThrow().getBalance());
            assertEquals(new BigDecimal("1040.25"), merchants.findById(12345L).orElseThrow().getBalance());
        } finally {
            executor.shutdownNow();
        }
    }
}
