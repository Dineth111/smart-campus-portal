package com.sliitpaf.campuscore.domain;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Document(collection = "ticket_comments")
@Getter
@Setter
@NoArgsConstructor
public class TicketComment {
    @Id
    private String id;
    @Indexed
    private String ticketId;
    private String authorId;
    private String authorName;
    private String body;
    private Instant createdAt = Instant.now();
}
