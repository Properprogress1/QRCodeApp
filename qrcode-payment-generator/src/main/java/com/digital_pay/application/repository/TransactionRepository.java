package com.digital_pay.application.repository;

import com.digital_pay.application.entity.Transaction;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import javax.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select entity from Transaction entity where entity.id = :id")
    Optional<Transaction> findForUpdate(@Param("id") String id);

    Optional<Transaction> findByUserIdAndRequestKey(Long userId, String requestKey);

    @Query("select t from Transaction t where t.userId in :individuals "
            + "and (t.merchantId = :merchant or t.recipientUserId in :individuals) "
            + "and (:account is null or t.userId = :account or t.merchantId = :account or t.recipientUserId = :account) "
            + "order by t.createdAt desc, t.id desc")
    List<Transaction> findDemoHistory(@Param("individuals") Collection<Long> individuals,
            @Param("merchant") Long merchantId, @Param("account") Long account, Pageable limit);
}