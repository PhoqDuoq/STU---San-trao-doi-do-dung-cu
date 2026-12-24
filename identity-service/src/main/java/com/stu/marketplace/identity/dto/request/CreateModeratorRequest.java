package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDate;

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

    @NotNull(message = "Nhập số điện thoại.")
    @Pattern(regexp = "^(0|\\+84)[0-9]{9,10}$", message = "Số điện thoại bắt đầu bằng 0 hoặc +84, tiếp theo là 9–10 chữ số.")
    private String phone;

    @NotNull(message = "Chọn ngày sinh.")
    @Past(message = "Ngày sinh phải trước hôm nay.")
    private LocalDate birthDate;

    @NotNull(message = "Nhập số CCCD.")
    @Pattern(regexp = "^[0-9]{12}$", message = "CCCD gồm đúng 12 chữ số.")
    private String citizenId;

    @NotBlank(message = "Nhập địa chỉ thường trú.")
    @Size(max = 500, message = "Địa chỉ tối đa 500 ký tự.")
    private String permanentAddress;
}
