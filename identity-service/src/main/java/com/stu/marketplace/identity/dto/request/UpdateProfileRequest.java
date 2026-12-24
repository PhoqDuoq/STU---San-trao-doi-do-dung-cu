package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

/** PATCH: trường null thì giữ nguyên; chuỗi rỗng thì xoá (bio, faculty). Ảnh đại diện đổi qua /users/me/avatar. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateProfileRequest {

    public static final String HANDLE_RE = "^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$";

    private String fullName;

    @Pattern(regexp = "^(0|\\+84)[0-9]{9,10}$", message = "Số điện thoại bắt đầu bằng 0 hoặc +84, tiếp theo là 9–10 chữ số.")
    private String phone;

    private String faculty;

    @Size(max = 500, message = "Giới thiệu tối đa 500 ký tự.")
    private String bio;

    @Pattern(regexp = HANDLE_RE, message = "Chỉ dùng chữ thường không dấu, số và dấu gạch ngang (3–30 ký tự).")
    private String handle;

    private Boolean showPhone;
}
