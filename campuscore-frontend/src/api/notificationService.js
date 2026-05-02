/**
 * Notification API client + small helpers shared by the bell, side panel, and full page.
 * Backend: /api/notifications/* (JWT required). UI pieces listen for NOTIFICATIONS_UPDATED_EVENT
 * to refresh counts/lists after read/delete without waiting for the next poll.
 */
import { http } from "./http";
import { normalizeRole, Roles } from "../auth/roles";

/** Browser event name; call emitNotificationsUpdated() after mutating notifications in the UI. */
export const NOTIFICATIONS_UPDATED_EVENT = "cc-notifications-updated";

/**
 * Picks the in-app route when the user opens a notification (booking vs resource, admin vs lecturer vs default).
 * Returns null if there is no specific destination (caller may fall back to /notifications or the panel).
 */
export function resolveNotificationPath(notification, user) {
  const type = notification?.type;
  const roles = (user?.roles ?? []).map(normalizeRole).filter(Boolean);
  const isAdmin = roles.includes(Roles.ADMIN);
  const isLecturer = roles.includes(Roles.LECTURER);
  const isTechnician = roles.includes(Roles.TECHNICIAN);
  const isManager = roles.includes(Roles.MANAGER);

  if (type === "TICKET_APPROVED_BY_MANAGER") {
    if (isTechnician) return "/technician/maintenance";
    if (isManager) return "/manager/tickets";
    if (isLecturer) return "/lecturer/ticket-respond";
    return null;
  }
  if (type === "TICKET_ASSIGNED_TO_TECHNICIAN" && isTechnician) {
    return "/technician/maintenance";
  }
  if (type === "TICKET_RESOLVED_BY_TECHNICIAN") {
    if (isTechnician) return "/technician/maintenance";
    if (isManager) return "/manager/tickets";
    if (isLecturer) return "/lecturer/ticket-respond";
    return null;
  }
  if (type === "TICKET_SUBMITTED" && (isManager || isAdmin)) {
    return "/manager/tickets";
  }
  if (type === "BOOKING_REQUESTED" && isAdmin) {
    return "/admin/bookings";
  }
  if (type === "BOOKING_APPROVED" || type === "BOOKING_REJECTED") {
    if (isLecturer) return "/lecturer/bookings";
    if (isManager) return "/manager/bookings";
    return "/bookings";
  }
  if (notification?.resourceId) {
    if (isAdmin) return `/admin/resources/${notification.resourceId}`;
    if (isLecturer) return `/lecturer/resources/${notification.resourceId}`;
    return `/resources/${notification.resourceId}`;
  }
  return null;
}

/** Notify all mounted notification UIs to refetch or update local state. */
export function emitNotificationsUpdated() {
  window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
}

/** Fetches the current user’s notification rows (newest first, capped by limit). */
export async function getMyNotifications(limit = 20) {
  const res = await http.get("/api/notifications/me", { params: { limit } });
  return res.data;
}

/** Unread count for the bell badge. */
export async function getMyUnreadCount() {
  const res = await http.get("/api/notifications/me/unread-count");
  return res.data?.unread ?? 0;
}

/** Marks one notification as read on the server. */
export async function markNotificationRead(id) {
  if (!id) return;
  await http.put(`/api/notifications/${id}/read`);
}

/** Permanently removes one notification for the current user. */
export async function deleteNotification(id) {
  if (!id) return;
  await http.delete(`/api/notifications/${id}`);
}

/** Fetches notification preferences for the current user. */
export async function getMyNotificationPreferences() {
  const res = await http.get("/api/notifications/me/preferences");
  return res.data;
}

/** Updates notification preferences for the current user. */
export async function updateMyNotificationPreferences(payload) {
  const res = await http.put("/api/notifications/me/preferences", payload);
  return res.data;
}
