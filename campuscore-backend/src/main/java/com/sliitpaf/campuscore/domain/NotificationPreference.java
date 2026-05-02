package com.sliitpaf.campuscore.domain;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Document(collection = "notification_preferences")
@Getter
@Setter
@NoArgsConstructor
public class NotificationPreference {

    @Id
    private String id;

    @Indexed(unique = true)
    private String userId;

    private boolean inAppEnabled = true;

    private boolean emailEnabled = true;

    private Map<String, Boolean> typePreferences = new HashMap<>();

    private Instant createdAt;

    private Instant updatedAt;
}
