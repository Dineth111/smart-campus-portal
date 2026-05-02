package com.sliitpaf.campuscore.dto.ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class TicketCommentRequest {
    @NotBlank @Size(max = 4000) private String body;
}
