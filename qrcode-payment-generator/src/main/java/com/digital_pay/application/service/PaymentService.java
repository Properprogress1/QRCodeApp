package com.digital_pay.application.service;

import com.digital_pay.application.dto.PaymentRequest;
import com.digital_pay.application.dto.PaymentResponse;
import com.digital_pay.application.dto.QRCodeResponse;
import com.digital_pay.application.entity.Merchant;
import com.digital_pay.application.entity.Transaction;
import com.digital_pay.application.entity.User;
import com.digital_pay.application.repository.MerchantRepository;
import com.digital_pay.application.repository.TransactionRepository;
import com.digital_pay.application.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Objects;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class PaymentService {

    private final UserRepository userRepository;
    private final MerchantRepository merchantRepository;
    private final TransactionRepository transactionRepository;
    private final QRCodeService qrCodeService;
    private final ObjectMapper objectMapper;

    @Transactional(rollbackFor = Exception.class)
    public QRCodeResponse generateQRCode(PaymentRequest request) throws Exception {
        return generateQRCode(request, null);
    }

    @Transactional(rollbackFor = Exception.class)
    public QRCodeResponse generateQRCode(PaymentRequest paymentRequest, String requestKey) throws Exception {
        Long payerId = paymentRequest.getUserId();
        Long recipientId = paymentRequest.getRecipientUserId();
        Long merchantId = paymentRequest.getMerchantId();
        if ((merchantId == null) == (recipientId == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_PAYMENT");
        }
        if (payerId.equals(recipientId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "SELF_PAYMENT");
        }
        if (requestKey != null) {
            requestKey = validatedKey(requestKey);
            userRepository.findForUpdate(paymentRequest.getUserId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));
            var existing = transactionRepository.findByUserIdAndRequestKey(paymentRequest.getUserId(), requestKey);
            if (existing.isPresent()) {
                Transaction record = existing.get();
                if (!Objects.equals(record.getMerchantId(), merchantId)
                        || !Objects.equals(record.getRecipientUserId(), recipientId)
                        || record.getAmount().compareTo(paymentRequest.getAmount()) != 0
                        || !record.getCurrency().equals(paymentRequest.getCurrency())
                        || !Objects.equals(record.getDescription(), paymentRequest.getDescription())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "REQUEST_KEY_CONFLICT");
                }
                return qrCode(record, paymentRequest);
            }
        }
        if (!userRepository.existsById(payerId)) throw missingUser();
        if (recipientId != null && !userRepository.existsById(recipientId)) throw missingUser();
        if (merchantId != null && !merchantRepository.existsById(merchantId)) throw missingMerchant();

        Transaction transaction = new Transaction();
        transaction.setRequestKey(requestKey);
        transaction.setAmount(paymentRequest.getAmount());
        transaction.setCurrency(paymentRequest.getCurrency());
        transaction.setMerchantId(merchantId);
        transaction.setRecipientUserId(recipientId);
        transaction.setUserId(paymentRequest.getUserId());
        transaction.setDescription(paymentRequest.getDescription());
        transaction.setStatus("PENDING");
        transaction.setCreatedAt(LocalDateTime.now());

        return qrCode(transactionRepository.save(transaction), paymentRequest);
    }

    public QRCodeResponse qrCode(Transaction transaction, PaymentRequest paymentRequest) throws Exception {
        String qrContent = objectMapper.writeValueAsString(transaction.getId());
        String qrCodeBase64 = qrCodeService.generateQRCode(qrContent);

        return QRCodeResponse.builder()
                .qrCodeBase64(qrCodeBase64)
                .transactionId(transaction.getId())
                .paymentPath("/payment/" + transaction.getId())
                .paymentDetails(paymentRequest)
                .build();
    }

    @Transactional
    public Transaction cancelPayment(String id, long userId, long merchantId, String requestKey) {
        Transaction record = lockTransaction(id);
        if (!Objects.equals(record.getUserId(), userId) || !Objects.equals(record.getMerchantId(), merchantId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND");
        }
        return cancel(record, requestKey);
    }

    @Transactional
    public Transaction cancelPayment(String id, String requestKey) {
        return cancel(lockTransaction(id), requestKey);
    }

    private Transaction cancel(Transaction record, String requestKey) {
        String key = validatedKey(requestKey);
        if (!key.equals(record.getRequestKey())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "CANCELLATION_FORBIDDEN");
        }
        if ("CANCELLED".equals(record.getStatus())) return record;
        if (!"PENDING".equals(record.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "ALREADY_PROCESSED");
        }
        record.setStatus("CANCELLED");
        return record;
    }

    private String validatedKey(String value) {
        try {
            String canonical = UUID.fromString(value == null ? "" : value).toString();
            if (canonical.equals(value)) return canonical;
        } catch (IllegalArgumentException ignored) {
            // Reject values that cannot identify a request.
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_REQUEST_KEY");
    }

    @Transactional
    public PaymentResponse processPayment(String transactionId) {
        return processPayment(transactionId, 1L);
    }

    @Transactional
    public PaymentResponse processPayment(String transactionId, long payerId) {
        Transaction transaction = lockTransaction(transactionId);

        if (transaction.getUserId() != payerId) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "PAYER_MISMATCH");
        }
        if ("CANCELLED".equals(transaction.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "PAYMENT_CANCELLED");
        }
        if (!"PENDING".equals(transaction.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "ALREADY_PROCESSED");
        }

        Long recipientId = transaction.getRecipientUserId();
        User recipient = null;
        User user;
        // Lock both individual accounts in ID order so opposite transfers can run concurrently.
        if (recipientId != null && recipientId < payerId) {
            recipient = userRepository.findForUpdate(recipientId).orElseThrow(this::missingUser);
            user = userRepository.findForUpdate(payerId).orElseThrow(this::missingUser);
        } else {
            user = userRepository.findForUpdate(payerId).orElseThrow(this::missingUser);
            if (recipientId != null) {
                recipient = userRepository.findForUpdate(recipientId).orElseThrow(this::missingUser);
            }
        }
        if (user.getBalance().compareTo(transaction.getAmount()) < 0) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "INSUFFICIENT_BALANCE");
        }

        BigDecimal recipientBalance;
        if (recipient != null) {
            recipient.setBalance(recipient.getBalance().add(transaction.getAmount()));
            recipientBalance = recipient.getBalance();
        } else {
            Merchant merchant = merchantRepository.findForUpdate(transaction.getMerchantId())
                    .orElseThrow(this::missingMerchant);
            merchant.setBalance(merchant.getBalance().add(transaction.getAmount()));
            recipientBalance = merchant.getBalance();
        }
        user.setBalance(user.getBalance().subtract(transaction.getAmount()));
        transaction.setStatus("COMPLETED");

        PaymentRequest paymentRequest = new PaymentRequest();
        paymentRequest.setAmount(transaction.getAmount());
        paymentRequest.setCurrency(transaction.getCurrency());
        paymentRequest.setMerchantId(transaction.getMerchantId());
        paymentRequest.setRecipientUserId(recipientId);
        paymentRequest.setUserId(transaction.getUserId());
        paymentRequest.setDescription(transaction.getDescription());

        return PaymentResponse.builder()
                .transactionId(transaction.getId())
                .status("SUCCESS")
                .userBalance(user.getBalance())
                .merchantBalance(recipientId == null ? recipientBalance : null)
                .recipientBalance(recipientBalance)
                .paymentDetails(paymentRequest)
                .build();
    }

    private Transaction lockTransaction(String id) {
        return transactionRepository.findForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND"));
    }

    private ResponseStatusException missingUser() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND");
    }

    private ResponseStatusException missingMerchant() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "MERCHANT_NOT_FOUND");
    }
}
