package com.digital_pay.application.controller;

import com.digital_pay.application.entity.Transaction;
import com.digital_pay.application.repository.MerchantRepository;
import com.digital_pay.application.repository.TransactionRepository;
import com.digital_pay.application.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import com.digital_pay.application.dto.QRCodeResponse;
import com.digital_pay.application.service.PaymentService;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/demo")
@RequiredArgsConstructor
public class DemoController {
    private static final long CUSTOMER = 1L;
    private static final long MERCHANT = 12345L;
    private final TransactionRepository transactions;
    private final PaymentService payments;
    private final UserRepository users;
    private final MerchantRepository merchants;

    @GetMapping("/overview")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Map<String, Object> overview() {
        var customer = users.findById(CUSTOMER).orElseThrow(this::missing);
        var merchant = merchants.findById(MERCHANT).orElseThrow(this::missing);
        List<Map<String, Object>> records = transactions
                .findTop500ByUserIdAndMerchantIdOrderByCreatedAtDesc(CUSTOMER, MERCHANT)
                .stream().map(this::details).collect(Collectors.toList());
        return Map.of("customerBalance", customer.getBalance().toPlainString(),
                "merchantBalance", merchant.getBalance().toPlainString(), "transactions", records);
    }

    @GetMapping("/transactions/{id}")
    public Map<String, Object> transaction(@PathVariable String id) {
        return details(scopedTransaction(id));
    }

    @GetMapping("/transactions/{id}/qr")
    public QRCodeResponse recover(@PathVariable String id) throws Exception {
        return payments.qrCode(scopedTransaction(id), null);
    }

    @GetMapping("/requests/current")
    public QRCodeResponse recoverCurrent(@RequestHeader("Idempotency-Key") String requestKey) throws Exception {
        if (requestKey.length() != 36) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_REQUEST_KEY");
        var record = transactions.findByUserIdAndRequestKey(CUSTOMER, requestKey)
                .filter(transaction -> transaction.getMerchantId() == MERCHANT)
                .orElseThrow(this::missing);
        return payments.qrCode(record, null);
    }

    @PostMapping("/transactions/{id}/cancel")
    public Map<String, Object> cancel(@PathVariable String id, @RequestHeader("Idempotency-Key") String requestKey) {
        return details(payments.cancelPayment(id, CUSTOMER, MERCHANT, requestKey));
    }

    private Transaction scopedTransaction(String id) {
        return transactions.findById(id)
                .filter(record -> record.getUserId() == CUSTOMER && record.getMerchantId() == MERCHANT)
                .orElseThrow(this::missing);
    }

    private Map<String, Object> details(Transaction record) {
        return Map.of("id", record.getId(), "amount", record.getAmount().toPlainString(),
                "currency", record.getCurrency(), "status", record.getStatus(),
                "createdAt", record.getCreatedAt().toString(), "userId", record.getUserId(),
                "merchantId", record.getMerchantId(), "paymentPath", "/payment/" + record.getId());
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND");
    }
}
