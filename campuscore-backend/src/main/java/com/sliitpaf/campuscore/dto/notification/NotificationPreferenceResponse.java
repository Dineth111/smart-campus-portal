package com.sliitpaf.campuscore.dto.notification;

import java.util.Map;

/** JSON shape returned by notification preference endpoints. */
public class NotificationPreferenceResponse {

    private boolean inAppEnabled;
    private boolean emailEnabled;
    private Map<String, Boolean> typePreferences;

    public NotificationPreferenceResponse() {
    }

    public boolean isInAppEnabled() {
        return inAppEnabled;
    }

    public void setInAppEnabled(boolean inAppEnabled) {
        this.inAppEnabled = inAppEnabled;
    }

    public boolean isEmailEnabled() {
        return emailEnabled;
    }

    public void setEmailEnabled(boolean emailEnabled) {
        this.emailEnabled = emailEnabled;
    }

    public Map<String, Boolean> getTypePreferences() {
        return typePreferences;
    }

    public void setTypePreferences(Map<String, Boolean> typePreferences) {
        this.typePreferences = typePreferences;
    }
}
