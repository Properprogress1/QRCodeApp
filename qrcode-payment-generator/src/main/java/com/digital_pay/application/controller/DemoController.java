package com.digital_pay.application.controller;

import com.digital_pay.application.entity.Transaction;
import com.digital_pay.application.repository.MerchantRepository;
import com.digital_pay.application.repository.TransactionRepository;
import com.digital_pay.application.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import com.digital_pay.application.dto.QRCodeResponse;
import com.digital_pay.application.service.PaymentService;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Objects;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/demo")
@RequiredArgsConstructor
public class DemoController {
    private static final long CUSTOMER = 1L;
    private static final long OTHER_INDIVIDUAL = 2L;
    private static final List<Long> INDIVIDUALS = List.of(CUSTOMER, OTHER_INDIVIDUAL);
    private static final long MERCHANT = 12345L;
    private final TransactionRepository transactions;
    private final PaymentService payments;
    private final UserRepository users;
    private final MerchantRepository merchants;

    @GetMapping("/overview")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Map<String, Object> overview(@RequestParam(required = false) Long account) {
        if (account != null && account != MERCHANT && !INDIVIDUALS.contains(account)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_PAYMENT");
        }
        var customer = users.findById(CUSTOMER).orElseThrow(this::missing);
        var individual = users.findById(OTHER_INDIVIDUAL).orElseThrow(this::missing);
        var merchant = merchants.findById(MERCHANT).orElseThrow(this::missing);
        List<Map<String, Object>> records = transactions
                .findDemoHistory(INDIVIDUALS, MERCHANT, account, PageRequest.of(0, 500))
                .stream().map(this::details).collect(Collectors.toList());
        return Map.of("customerBalance", customer.getBalance().toPlainString(),
                "merchantBalance", merchant.getBalance().toPlainString(),
                "individualBalance", individual.getBalance().toPlainString(), "transactions", records);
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
        var matches = INDIVIDUALS.stream()
                .flatMap(id -> transactions.findByUserIdAndRequestKey(id, requestKey).stream())
                .filter(this::isDemoTransaction).collect(Collectors.toList());
        if (matches.size() != 1) throw missing();
        var record = matches.get(0);
        return payments.qrCode(record, null);
    }

    @PostMapping("/transactions/{id}/cancel")
    public Map<String, Object> cancel(@PathVariable String id, @RequestHeader("Idempotency-Key") String requestKey) {
        scopedTransaction(id);
        return details(payments.cancelPayment(id, requestKey));
    }

    private Transaction scopedTransaction(String id) {
        return transactions.findById(id)
                .filter(this::isDemoTransaction)
                .orElseThrow(this::missing);
    }

    private boolean isDemoTransaction(Transaction record) {
        return INDIVIDUALS.contains(record.getUserId())
                && (Objects.equals(record.getMerchantId(), MERCHANT)
                    || (record.getRecipientUserId() != null && INDIVIDUALS.contains(record.getRecipientUserId())));
    }

    private Map<String, Object> details(Transaction record) {
        var details = new HashMap<String, Object>(Map.of("id", record.getId(), "amount", record.getAmount().toPlainString(),
                "currency", record.getCurrency(), "status", record.getStatus(),
                "createdAt", record.getCreatedAt().toString(), "userId", record.getUserId(),
                "paymentPath", "/payment/" + record.getId()));
        if (record.getRecipientUserId() == null) details.put("merchantId", record.getMerchantId());
        else details.put("recipientUserId", record.getRecipientUserId());
        if (record.getDescription() != null) details.put("description", record.getDescription());
        return details;
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND");
    }
}
