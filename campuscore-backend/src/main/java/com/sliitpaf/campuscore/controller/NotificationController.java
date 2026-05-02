package com.sliitpaf.campuscore.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sliitpaf.campuscore.dto.notification.NotificationPreferenceRequest;
import com.sliitpaf.campuscore.dto.notification.NotificationPreferenceResponse;
import com.sliitpaf.campuscore.dto.notification.NotificationResponseDTO;
import com.sliitpaf.campuscore.security.CurrentUserHelper;
import com.sliitpaf.campuscore.service.NotificationPreferenceService;
import com.sliitpaf.campuscore.service.NotificationService;

/**
 * REST API for the signed-in user’s in-app notifications (MongoDB-backed).
 * Matches the frontend notificationService.js paths; all routes require a valid JWT except CORS preflight.
 */
@RestController
@CrossOrigin(originPatterns = { "http://localhost:517*", "http://localhost:3000" })
public class NotificationController {

    private final NotificationService notificationService;
    private final NotificationPreferenceService notificationPreferenceService;
    private final CurrentUserHelper currentUserHelper;

    public NotificationController(
            NotificationService notificationService,
            NotificationPreferenceService notificationPreferenceService,
            CurrentUserHelper currentUserHelper) {
        this.notificationService = notificationService;
        this.notificationPreferenceService = notificationPreferenceService;
        this.currentUserHelper = currentUserHelper;
    }

    /** Lists notifications for the current user, newest first, capped by {@code limit} (service clamps to 200). */
    @GetMapping("/api/notifications/me")
    public ResponseEntity<List<NotificationResponseDTO>> getMyNotifications(
            @RequestParam(defaultValue = "20") int limit) {

        String userId = currentUserHelper.getCurrentUserId();
        return ResponseEntity.ok(notificationService.getNotificationsForUser(userId, limit));
    }

    /** Unread count for the header bell badge ({@code unread} in JSON). */
    @GetMapping("/api/notifications/me/unread-count")
    public ResponseEntity<Map<String, Object>> getMyUnreadCount() {
        String userId = currentUserHelper.getCurrentUserId();
        long count = notificationService.getUnreadCountForUser(userId);
        return ResponseEntity.ok(Map.of("unread", count));
    }

    /** Marks one notification as read; id must belong to the current user. */
    @PutMapping("/api/notifications/{id}/read")
    public ResponseEntity<Void> markRead(@PathVariable String id) {
        String userId = currentUserHelper.getCurrentUserId();
        notificationService.markAsRead(userId, id);
        return ResponseEntity.noContent().build();
    }

    /** Permanently deletes one notification row for the current user only. */
    @DeleteMapping("/api/notifications/{id}")
    public ResponseEntity<Void> deleteMyNotification(@PathVariable String id) {
        String userId = currentUserHelper.getCurrentUserId();
        notificationService.deleteForUser(userId, id);
        return ResponseEntity.noContent().build();
    }

    /** Gets per-user notification preferences (in-app + email). */
    @GetMapping("/api/notifications/me/preferences")
    public ResponseEntity<NotificationPreferenceResponse> getMyPreferences() {
        String userId = currentUserHelper.getCurrentUserId();
        return ResponseEntity.ok(notificationPreferenceService.getPreferences(userId));
    }

    /** Updates per-user notification preferences (partial updates supported). */
    @PutMapping("/api/notifications/me/preferences")
    public ResponseEntity<NotificationPreferenceResponse> updateMyPreferences(
            @RequestBody NotificationPreferenceRequest request) {
        String userId = currentUserHelper.getCurrentUserId();
        return ResponseEntity.ok(notificationPreferenceService.updatePreferences(userId, request));
    }
}
