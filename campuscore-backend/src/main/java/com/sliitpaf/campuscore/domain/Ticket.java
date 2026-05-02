package com.sliitpaf.campuscore.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Document(collection = "tickets")
@Getter
@Setter
@NoArgsConstructor
public class Ticket {

    @Id
    private String id;

    @Indexed
    private String resourceId;
    private String resourceName;
    private String category;
    private String description;
    private Priority priority = Priority.MEDIUM;
    private Status status = Status.OPEN;
    @Indexed
    private String assignedTo;
    private String assignedToName;
    @Indexed
    private String createdBy;
    private String createdByName;
    private String resolutionNotes;
    private List<Attachment> attachments = new ArrayList<>();
    private Instant createdAt;
    private Instant updatedAt;

    public enum Status {
        OPEN,
        IN_PROGRESS,
        RESOLVED,
        CLOSED,
        REJECTED,
        /** Soft-removed from staff lists; still visible to the submitter. */
        DELETED
    }

    public enum Priority {
        LOW, MEDIUM, HIGH, CRITICAL
    }

    @Getter
    @Setter
    @NoArgsConstructor
    public static class Attachment {
        private String id;
        private String originalFilename;
        private String contentType;
        private long size;
        private String storedObjectName;
    }
}
