package com.sliitpaf.campuscore.dto.ticket;

import java.time.Instant;
import java.util.List;

import com.sliitpaf.campuscore.domain.Ticket;

import lombok.Builder;
import lombok.Value;

@Value
@Builder
public class TicketResponse {
    String id;
    String resourceId;
    String resourceName;
    String category;
    String description;
    Ticket.Priority priority;
    Ticket.Status status;
    String assignedTo;
    String assignedToName;
    String createdBy;
    String createdByName;
    String resolutionNotes;
    List<TicketAttachmentResponse> attachments;
    Instant createdAt;
    Instant updatedAt;
}
