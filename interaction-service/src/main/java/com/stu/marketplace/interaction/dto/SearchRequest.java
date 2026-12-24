package com.stu.marketplace.interaction.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class SearchRequest {

    @NotNull(message = "Kind is required")
    @Pattern(regexp = "RECENT|SAVED", message = "Kind must be RECENT or SAVED")
    private String kind;

    @NotBlank(message = "Label is required")
    @Size(max = 120, message = "Label cannot exceed 120 characters")
    private String label;

    @NotNull(message = "Query is required")
    @Size(max = 500, message = "Query cannot exceed 500 characters")
    private String query;
}
