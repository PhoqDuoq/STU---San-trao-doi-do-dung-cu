package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDate;

/** Token + thông tin người dùng tự nhập. MSSV luôn lấy từ email; fullName chỉ dùng khi danh bạ sinh viên chưa có tên. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class SignupCompleteRequest {

    @NotBlank(message = "Token cannot be blank")
    private String token;

    @NotBlank(message = "Phone cannot be blank")
    @Pattern(regexp = "^(0|\\+84)[0-9]{9,10}$", message = "Phone number must be valid Vietnamese phone format")
    private String phone;

    @NotBlank(message = "Password cannot be blank")
    @Size(min = 6, max = 50, message = "Password must be between 6 and 50 characters")
    private String password;

    @NotNull(message = "Chọn ngày sinh.")
    @Past(message = "Ngày sinh phải trước hôm nay.")
    private LocalDate birthDate;

    @NotNull(message = "Nhập số CCCD.")
    @Pattern(regexp = "^[0-9]{12}$", message = "CCCD gồm đúng 12 chữ số.")
    private String citizenId;

    @NotBlank(message = "Nhập địa chỉ thường trú.")
    @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự.")
    private String permanentAddress;

    @Size(max = 150, message = "Full name cannot exceed 150 characters")
    private String fullName;
}
