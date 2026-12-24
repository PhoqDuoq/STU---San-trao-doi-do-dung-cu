package com.stu.marketplace.identity.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SignupStartRequest {

    @NotBlank(message = "Email cannot be blank")
    @Email(message = "Email must be valid format")
    @Pattern(regexp = "(?i)^\\s*[A-Za-z0-9]{5,20}@student\\.stu\\.edu\\.vn\\s*$", message = "Only @student.stu.edu.vn email addresses are allowed")
    private String email;
}
