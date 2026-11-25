package com.digital_pay.application.controller;

import com.digital_pay.application.entity.Transaction;
import com.digital_pay.application.repository.MerchantRepository;
import com.digital_pay.application.repository.TransactionRepository;
import com.digital_pay.application.repository.UserRepository;
import lombok.RequiredArgsConstructor;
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
        return transactions.findById(id)
                .filter(record -> record.getUserId() == CUSTOMER && record.getMerchantId() == MERCHANT)
                .map(this::details).orElseThrow(this::missing);
    }

    private Map<String, Object> details(Transaction record) {
        return Map.of("id", record.getId(), "amount", record.getAmount().toPlainString(),
                "currency", record.getCurrency(), "status", record.getStatus(),
                "createdAt", record.getCreatedAt().toString(), "userId", record.getUserId(),
                "merchantId", record.getMerchantId());
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND");
    }
}
