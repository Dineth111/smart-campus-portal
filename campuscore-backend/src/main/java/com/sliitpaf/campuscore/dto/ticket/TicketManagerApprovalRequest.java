package com.sliitpaf.campuscore.dto.ticket;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class TicketManagerApprovalRequest {

    public enum Decision {
        APPROVE,
        REJECT
    }

    @NotNull private Decision decision;
}
