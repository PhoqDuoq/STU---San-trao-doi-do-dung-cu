package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SignupVerifyRequest {

    @NotBlank(message = "Email cannot be blank")
    private String email;

    @NotNull(message = "Nhập mã xác nhận.")
    @Pattern(regexp = "^[0-9]{6}$", message = "Mã xác nhận gồm đúng 6 chữ số.")
    private String code;
}
