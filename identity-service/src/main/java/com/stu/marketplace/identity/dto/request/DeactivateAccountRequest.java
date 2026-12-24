package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DeactivateAccountRequest {

    @NotBlank(message = "Nhập mật khẩu hiện tại.")
    private String password;
}
