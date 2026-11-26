package com.digital_pay.application;

import com.digital_pay.application.dto.PaymentRequest;
import com.digital_pay.application.repository.MerchantRepository;
import com.digital_pay.application.repository.UserRepository;
import com.digital_pay.application.service.PaymentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import java.util.UUID;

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
    @Test
    void sameKeyRecoversOneRequestAndCancellationDoesNotMoveBalances() throws Exception {
        PaymentRequest request = new PaymentRequest();
        request.setUserId(1L);
        request.setMerchantId(12345L);
        request.setCurrency("USD");
        request.setAmount(new BigDecimal("8.50"));
        String key = UUID.randomUUID().toString();
        var original = payments.generateQRCode(request, key);
        var recovered = payments.generateQRCode(request, key);
        assertEquals(original.getTransactionId(), recovered.getTransactionId());
        assertEquals(original.getQrCodeBase64(), recovered.getQrCodeBase64());
        assertEquals("/payment/" + original.getTransactionId(), original.getPaymentPath());
        request.setAmount(new BigDecimal("9.00"));
        assertEquals(HttpStatus.CONFLICT,
                assertThrows(ResponseStatusException.class, () -> payments.generateQRCode(request, key)).getStatus());

        String id = original.getTransactionId();
        var customerBalance = users.findById(1L).orElseThrow().getBalance();
        var merchantBalance = merchants.findById(12345L).orElseThrow().getBalance();
        assertEquals(HttpStatus.FORBIDDEN,
                assertThrows(ResponseStatusException.class,
                        () -> payments.cancelPayment(id, 1L, 12345L, UUID.randomUUID().toString())).getStatus());
        assertEquals("CANCELLED", payments.cancelPayment(id, 1L, 12345L, key).getStatus());
        assertEquals("CANCELLED", payments.cancelPayment(id, 1L, 12345L, key).getStatus());
        assertEquals("PAYMENT_CANCELLED",
                assertThrows(ResponseStatusException.class, () -> payments.processPayment(id)).getReason());
        assertEquals(customerBalance, users.findById(1L).orElseThrow().getBalance());
        assertEquals(merchantBalance, merchants.findById(12345L).orElseThrow().getBalance());
    }

    @Test
    @Transactional
    void individualRequestMovesBalancesOnlyWhenTheNamedPayerConfirms() throws Exception {
        var payerBefore = users.findById(2L).orElseThrow().getBalance();
        var recipientBefore = users.findById(1L).orElseThrow().getBalance();
        var amount = new BigDecimal("12.50");
        PaymentRequest request = new PaymentRequest();
        request.setUserId(2L);
        request.setRecipientUserId(2L);
        request.setCurrency("USD");
        request.setAmount(amount);

        assertEquals("SELF_PAYMENT",
                assertThrows(ResponseStatusException.class, () -> payments.generateQRCode(request)).getReason());
        request.setRecipientUserId(1L);
        String id = payments.generateQRCode(request).getTransactionId();
        assertEquals("PAYER_MISMATCH",
                assertThrows(ResponseStatusException.class, () -> payments.processPayment(id, 1L)).getReason());

        var result = payments.processPayment(id, 2L);
        assertEquals("SUCCESS", result.getStatus());
        assertEquals(payerBefore.subtract(amount), result.getUserBalance());
        assertEquals(recipientBefore.add(amount), result.getRecipientBalance());
        assertEquals("ALREADY_PROCESSED",
                assertThrows(ResponseStatusException.class, () -> payments.processPayment(id, 2L)).getReason());
        assertEquals(payerBefore.subtract(amount), users.findById(2L).orElseThrow().getBalance());
        assertEquals(recipientBefore.add(amount), users.findById(1L).orElseThrow().getBalance());
    }

}
