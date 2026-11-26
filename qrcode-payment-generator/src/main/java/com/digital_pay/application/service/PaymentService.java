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
        if (requestKey != null) {
            requestKey = validatedKey(requestKey);
            userRepository.findForUpdate(paymentRequest.getUserId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));
            var existing = transactionRepository.findByUserIdAndRequestKey(paymentRequest.getUserId(), requestKey);
            if (existing.isPresent()) {
                Transaction record = existing.get();
                if (!record.getMerchantId().equals(paymentRequest.getMerchantId())
                        || record.getAmount().compareTo(paymentRequest.getAmount()) != 0
                        || !record.getCurrency().equals(paymentRequest.getCurrency())
                        || !Objects.equals(record.getDescription(), paymentRequest.getDescription())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "REQUEST_KEY_CONFLICT");
                }
                return qrCode(record, paymentRequest);
            }
        }
        validateEntities(paymentRequest.getUserId(), paymentRequest.getMerchantId());

        Transaction transaction = new Transaction();
        transaction.setRequestKey(requestKey);
        transaction.setAmount(paymentRequest.getAmount());
        transaction.setCurrency(paymentRequest.getCurrency());
        transaction.setMerchantId(paymentRequest.getMerchantId());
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
        String key = validatedKey(requestKey);
        Transaction record = transactionRepository.findForUpdate(id)
                .filter(transaction -> transaction.getUserId() == userId && transaction.getMerchantId() == merchantId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND"));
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
            String canonical = UUID.fromString(value).toString();
            if (canonical.equals(value)) return canonical;
        } catch (IllegalArgumentException ignored) {
            // Reject values that cannot identify a request.
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "INVALID_REQUEST_KEY");
    }

    @Transactional
    public PaymentResponse processPayment(String transactionId) {

        Transaction transaction = transactionRepository.findForUpdate(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "TRANSACTION_NOT_FOUND"));

        if ("CANCELLED".equals(transaction.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "PAYMENT_CANCELLED");
        }
        if (!"PENDING".equals(transaction.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "ALREADY_PROCESSED");
        }

        User user = userRepository.findForUpdate(transaction.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));

        Merchant merchant = merchantRepository.findForUpdate(transaction.getMerchantId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "MERCHANT_NOT_FOUND"));

        if (user.getBalance().compareTo(transaction.getAmount()) < 0) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "INSUFFICIENT_BALANCE");
        }

        user.setBalance(user.getBalance().subtract(transaction.getAmount()));
        merchant.setBalance(merchant.getBalance().add(transaction.getAmount()));


        transaction.setStatus("COMPLETED");


        userRepository.save(user);
        merchantRepository.save(merchant);
        transactionRepository.save(transaction);


        PaymentRequest paymentRequest = new PaymentRequest();
        paymentRequest.setAmount(transaction.getAmount());
        paymentRequest.setCurrency(transaction.getCurrency());
        paymentRequest.setMerchantId(transaction.getMerchantId());
        paymentRequest.setUserId(transaction.getUserId());
        paymentRequest.setDescription(transaction.getDescription());

        return PaymentResponse.builder()
                .transactionId(transaction.getId())
                .status("SUCCESS")
                .userBalance(user.getBalance())
                .merchantBalance(merchant.getBalance())
                .paymentDetails(paymentRequest)
                .build();
    }

    private void validateEntities(Long userId, Long merchantId) {

        boolean userExists = userRepository.existsById(userId);
        boolean merchantExists = merchantRepository.existsById(merchantId);


        if (!userExists) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND");
        }
        if (!merchantExists) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "MERCHANT_NOT_FOUND");
        }
    }
}
