package com.sliitpaf.campuscore.domain;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Document(collection = "notifications")
@Getter
@Setter
@NoArgsConstructor
public class Notification {

    @Id
    private String id;

    private String userId;

    /**
     * Machine-friendly type for the notification.
     *
     * <p>
     * Keep this stable for frontend filtering later if needed.
     */
    private String type;

    private String title;

    private String message;

    /** Optional reference for deep-linking / traceability. */
    private String resourceId;

    /** Set when the notification relates to a specific booking. */
    private String bookingId;

    /** Set when the notification relates to a maintenance ticket. */
    private String ticketId;

    private Instant createdAt;

    private boolean read;

    private Instant readAt;
}
