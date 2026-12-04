package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateModeratorRequest {

    @NotBlank(message = "Họ tên không được để trống")
    @Size(max = 150, message = "Họ tên tối đa 150 ký tự")
    private String fullName;

    @NotBlank(message = "Email không được để trống")
    @Email(message = "Email không đúng định dạng")
    private String email;

    @NotBlank(message = "Mật khẩu không được để trống")
    @Size(min = 8, max = 32, message = "Mật khẩu phải từ 8 đến 32 ký tự")
    private String password;

    private String phone;

    @NotBlank(message = "Số CCCD không được để trống")
    private String citizenId;

    private String birthDate; // Format YYYY-MM-DD

    @NotBlank(message = "Hộ khẩu thường trú không được để trống")
    private String permanentAddress;
}
