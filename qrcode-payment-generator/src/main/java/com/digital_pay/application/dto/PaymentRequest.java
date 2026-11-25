package com.digital_pay.application.dto;

import lombok.Data;
import javax.validation.constraints.NotNull;
import javax.validation.constraints.Positive;
import javax.validation.constraints.Digits;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;
import java.math.BigDecimal;

@Data
public class PaymentRequest {
    @NotNull
    @Positive
    @Digits(integer = 17, fraction = 2)
    private BigDecimal amount;

    @NotBlank
    @Size(max = 50)
    private String currency;

    @NotNull
    private Long merchantId;

    @Size(max = 255)
    private String description;

    @NotNull
    private Long userId;
}
