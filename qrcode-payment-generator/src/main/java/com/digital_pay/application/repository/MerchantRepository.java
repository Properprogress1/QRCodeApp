package com.digital_pay.application.repository;

import com.digital_pay.application.entity.Merchant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import javax.persistence.LockModeType;
import java.util.Optional;

public interface MerchantRepository extends JpaRepository<Merchant, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select entity from Merchant entity where entity.id = :id")
    Optional<Merchant> findForUpdate(@Param("id") Long id);
}