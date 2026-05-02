package com.sliitpaf.campuscore.service;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.domain.NotificationPreference;
import com.sliitpaf.campuscore.dto.notification.NotificationPreferenceRequest;
import com.sliitpaf.campuscore.dto.notification.NotificationPreferenceResponse;
import com.sliitpaf.campuscore.repository.NotificationPreferenceRepository;

@Service
public class NotificationPreferenceService {

    private static final String TYPE_BOOKING = "BOOKING";
    private static final String TYPE_TICKET = "TICKET";
    private static final String TYPE_RESOURCE = "RESOURCE";
    private static final String TYPE_SYSTEM = "SYSTEM";

    private final NotificationPreferenceRepository preferenceRepository;

    public NotificationPreferenceService(NotificationPreferenceRepository preferenceRepository) {
        this.preferenceRepository = preferenceRepository;
    }

    public NotificationPreferenceResponse getPreferences(String userId) {
        NotificationPreference pref = preferenceRepository.findByUserId(userId)
                .orElseGet(() -> createDefault(userId));
        return toResponse(pref);
    }

    public NotificationPreferenceResponse updatePreferences(String userId, NotificationPreferenceRequest request) {
        NotificationPreference pref = preferenceRepository.findByUserId(userId)
                .orElseGet(() -> createDefault(userId));

        if (request != null) {
            if (request.getInAppEnabled() != null) {
                pref.setInAppEnabled(request.getInAppEnabled());
            }
            if (request.getEmailEnabled() != null) {
                pref.setEmailEnabled(request.getEmailEnabled());
            }
            if (request.getTypePreferences() != null) {
                Map<String, Boolean> merged = mergeTypePreferences(pref.getTypePreferences(), request.getTypePreferences());
                pref.setTypePreferences(merged);
            }
        }

        pref.setUpdatedAt(Instant.now());
        preferenceRepository.save(pref);
        return toResponse(pref);
    }

    public boolean isInAppEnabled(String userId) {
        if (userId == null || userId.isBlank()) {
            return true;
        }
        return preferenceRepository.findByUserId(userId)
                .map(NotificationPreference::isInAppEnabled)
                .orElse(true);
    }

    public boolean isEmailEnabled(String userId) {
        if (userId == null || userId.isBlank()) {
            return true;
        }
        return preferenceRepository.findByUserId(userId)
                .map(NotificationPreference::isEmailEnabled)
                .orElse(true);
    }

    private NotificationPreference createDefault(String userId) {
        NotificationPreference pref = new NotificationPreference();
        pref.setUserId(userId);
        pref.setInAppEnabled(true);
        pref.setEmailEnabled(true);
        pref.setTypePreferences(buildDefaultTypePreferences());
        Instant now = Instant.now();
        pref.setCreatedAt(now);
        pref.setUpdatedAt(now);
        return preferenceRepository.save(pref);
    }

    private static Map<String, Boolean> buildDefaultTypePreferences() {
        Map<String, Boolean> defaults = new HashMap<>();
        defaults.put(TYPE_BOOKING, true);
        defaults.put(TYPE_TICKET, true);
        defaults.put(TYPE_RESOURCE, true);
        defaults.put(TYPE_SYSTEM, true);
        return defaults;
    }

    private static Map<String, Boolean> mergeTypePreferences(
            Map<String, Boolean> current,
            Map<String, Boolean> updates) {
        Map<String, Boolean> merged = new HashMap<>();
        if (current != null) {
            merged.putAll(current);
        }
        if (updates != null) {
            for (Map.Entry<String, Boolean> entry : updates.entrySet()) {
                if (entry.getKey() == null || entry.getKey().isBlank()) {
                    continue;
                }
                if (entry.getValue() == null) {
                    continue;
                }
                merged.put(entry.getKey(), entry.getValue());
            }
        }

        // Ensure default keys always exist.
        merged.putIfAbsent(TYPE_BOOKING, true);
        merged.putIfAbsent(TYPE_TICKET, true);
        merged.putIfAbsent(TYPE_RESOURCE, true);
        merged.putIfAbsent(TYPE_SYSTEM, true);
        return merged;
    }

    private static NotificationPreferenceResponse toResponse(NotificationPreference pref) {
        NotificationPreferenceResponse res = new NotificationPreferenceResponse();
        res.setInAppEnabled(pref.isInAppEnabled());
        res.setEmailEnabled(pref.isEmailEnabled());
        res.setTypePreferences(pref.getTypePreferences());
        return res;
    }
}
