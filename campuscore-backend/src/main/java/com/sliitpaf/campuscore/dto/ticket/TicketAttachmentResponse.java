package com.sliitpaf.campuscore.dto.ticket;

import com.sliitpaf.campuscore.domain.Ticket;

import lombok.Value;

@Value
public class TicketAttachmentResponse {
    String id;
    String originalFilename;
    String contentType;
    long size;
    String downloadPath;

    public static TicketAttachmentResponse from(Ticket.Attachment a, String ticketId) {
        return new TicketAttachmentResponse(
            a.getId(),
            a.getOriginalFilename(),
            a.getContentType(),
            a.getSize(),
            "/api/tickets/" + ticketId + "/attachments/" + a.getId()
        );
    }
}
