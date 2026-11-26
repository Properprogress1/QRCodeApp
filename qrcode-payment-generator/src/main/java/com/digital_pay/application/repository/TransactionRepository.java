package com.digital_pay.application.repository;

import com.digital_pay.application.entity.Transaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import javax.persistence.LockModeType;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select entity from Transaction entity where entity.id = :id")
    Optional<Transaction> findForUpdate(@Param("id") String id);

    Optional<Transaction> findByUserIdAndRequestKey(Long userId, String requestKey);

    java.util.List<Transaction> findTop500ByUserIdAndMerchantIdOrderByCreatedAtDesc(Long userId, Long merchantId);
}