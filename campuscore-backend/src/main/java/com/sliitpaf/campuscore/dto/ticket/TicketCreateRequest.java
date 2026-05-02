package com.sliitpaf.campuscore.dto.ticket;

import com.sliitpaf.campuscore.domain.Ticket;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class TicketCreateRequest {
    @NotBlank private String resourceId;
    @NotBlank @Size(max = 120) private String category;
    @NotBlank @Size(max = 8000) private String description;
    private Ticket.Priority priority = Ticket.Priority.MEDIUM;
}
