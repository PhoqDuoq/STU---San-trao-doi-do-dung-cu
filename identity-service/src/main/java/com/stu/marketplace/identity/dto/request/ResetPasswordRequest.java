package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ResetPasswordRequest {

    @NotBlank(message = "Email cannot be blank")
    private String email;

    @NotNull(message = "Nhập mã xác nhận.")
    @Pattern(regexp = "^[0-9]{6}$", message = "Mã xác nhận gồm đúng 6 chữ số.")
    private String code;

    @NotBlank(message = "New password cannot be blank")
    @Size(min = 6, max = 50, message = "New password must be between 6 and 50 characters")
    private String newPassword;
}
