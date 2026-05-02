package com.sliitpaf.campuscore.dto.ticket;

import com.sliitpaf.campuscore.domain.Ticket;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class TicketStatusUpdateRequest {
    @NotNull private Ticket.Status status;
    @Size(max = 8000) private String resolutionNotes;
}
