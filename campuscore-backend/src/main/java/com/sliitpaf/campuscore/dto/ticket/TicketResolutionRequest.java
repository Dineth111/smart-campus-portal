package com.sliitpaf.campuscore.dto.ticket;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class TicketResolutionRequest {
    @Size(max = 8000) private String resolutionNotes;
}
