package com.sliitpaf.campuscore.dto.ticket;

import lombok.Data;

@Data
public class TicketAssignRequest {
    /** Technician id, or blank / null to clear assignment. */
    private String technicianUserId;
}
