package com.sliitpaf.campuscore.dto.notification;

import java.util.Map;

/** Incoming JSON payload for updating notification preferences (partial updates supported). */
public class NotificationPreferenceRequest {

    private Boolean inAppEnabled;
    private Boolean emailEnabled;
    private Map<String, Boolean> typePreferences;

    public NotificationPreferenceRequest() {
    }

    public Boolean getInAppEnabled() {
        return inAppEnabled;
    }

    public void setInAppEnabled(Boolean inAppEnabled) {
        this.inAppEnabled = inAppEnabled;
    }

    public Boolean getEmailEnabled() {
        return emailEnabled;
    }

    public void setEmailEnabled(Boolean emailEnabled) {
        this.emailEnabled = emailEnabled;
    }

    public Map<String, Boolean> getTypePreferences() {
        return typePreferences;
    }

    public void setTypePreferences(Map<String, Boolean> typePreferences) {
        this.typePreferences = typePreferences;
    }
}
