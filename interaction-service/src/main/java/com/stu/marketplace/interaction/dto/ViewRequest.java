package com.stu.marketplace.interaction.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ViewRequest {

    @NotNull(message = "Listing ID is required")
    @Positive(message = "Listing ID must be positive")
    private Long listingId;

    @Positive(message = "Category ID must be positive")
    private Long categoryId;
}
