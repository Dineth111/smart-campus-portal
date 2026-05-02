package com.sliitpaf.campuscore.dto.ticket;

import java.time.Instant;

import com.sliitpaf.campuscore.domain.TicketComment;

import lombok.Value;

@Value
public class TicketCommentResponse {
    String id;
    String ticketId;
    String authorId;
    String authorName;
    String body;
    Instant createdAt;

    public static TicketCommentResponse from(TicketComment c) {
        return new TicketCommentResponse(
            c.getId(), c.getTicketId(), c.getAuthorId(), c.getAuthorName(), c.getBody(), c.getCreatedAt()
        );
    }
}
