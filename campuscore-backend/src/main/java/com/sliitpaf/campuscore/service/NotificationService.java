package com.sliitpaf.campuscore.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.domain.Booking;
import com.sliitpaf.campuscore.domain.Notification;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.domain.Ticket;
import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.dto.notification.NotificationResponseDTO;
import com.sliitpaf.campuscore.repository.NotificationRepository;
import com.sliitpaf.campuscore.repository.UserRepository;
import com.sliitpaf.campuscore.security.Roles;

/**
 * Creates notification documents when resources/bookings change, and serves read/update/delete for the REST layer.
 * Types {@link #TYPE_RESOURCE_CREATED}, {@link #TYPE_BOOKING_REQUESTED}, etc. align with frontend routing logic.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    public static final String TYPE_RESOURCE_CREATED = "RESOURCE_CREATED";
    public static final String TYPE_BOOKING_REQUESTED = "BOOKING_REQUESTED";
    public static final String TYPE_BOOKING_APPROVED = "BOOKING_APPROVED";
    public static final String TYPE_BOOKING_REJECTED = "BOOKING_REJECTED";
    public static final String TYPE_TICKET_APPROVED_BY_MANAGER = "TICKET_APPROVED_BY_MANAGER";
    public static final String TYPE_TICKET_SUBMITTED = "TICKET_SUBMITTED";
    public static final String TYPE_TICKET_ASSIGNED_TO_TECHNICIAN = "TICKET_ASSIGNED_TO_TECHNICIAN";
    /** Fired to managers and to the LECTURE reporter when a technician sets the ticket to RESOLVED. */
    public static final String TYPE_TICKET_RESOLVED_BY_TECHNICIAN = "TICKET_RESOLVED_BY_TECHNICIAN";

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final EmailBroadcastService emailBroadcastService;
    private final NotificationPreferenceService notificationPreferenceService;

    public NotificationService(
            NotificationRepository notificationRepository,
            UserRepository userRepository,
            EmailBroadcastService emailBroadcastService,
            NotificationPreferenceService notificationPreferenceService) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.emailBroadcastService = emailBroadcastService;
        this.notificationPreferenceService = notificationPreferenceService;
    }

    /**
     * Creates a notification for every user in the system.
     *
     * <p>
     * This stores notifications (MongoDB) — it does not push via email/websocket.
     */
    public void notifyAllUsersResourceCreated(Resource resource) {
        if (resource == null || resource.getId() == null) {
            return;
        }

        // Guard against duplicate broadcasts (e.g., double-submit). If we've already created
        // resource-created notifications for this resource, don't create/send again.
        try {
            if (notificationRepository.existsByTypeAndResourceId(TYPE_RESOURCE_CREATED, resource.getId())) {
                log.info("Skipping duplicate RESOURCE_CREATED broadcast for resourceId={}", resource.getId());
                return;
            }
        } catch (RuntimeException ex) {
            // Don't block the notification flow if the existence check fails.
            log.warn("Failed to check existing RESOURCE_CREATED notifications for resourceId={}", resource.getId(), ex);
        }

        List<User> users = userRepository.findAll();
        if (users.isEmpty()) {
            return;
        }

        Instant now = Instant.now();
        String title = "New resource added";
        String message = "A new resource was added: " + safe(resource.getName())
                + " (" + safe(resource.getType()) + ")";

        List<Notification> batch = new ArrayList<>(users.size());
        for (User user : users) {
            if (user == null || user.getId() == null) {
                continue;
            }
            if (!isInAppEnabled(user.getId())) {
                continue;
            }

            Notification n = new Notification();
            n.setUserId(user.getId());
            n.setType(TYPE_RESOURCE_CREATED);
            n.setTitle(title);
            n.setMessage(message);
            n.setResourceId(resource.getId());
            n.setCreatedAt(now);
            n.setRead(false);
            batch.add(n);
        }

        if (!batch.isEmpty()) {
            notificationRepository.saveAll(batch);
        }

        // Email sending is optional and guarded by configuration inside EmailBroadcastService.
        try {
            if (emailBroadcastService != null) {
                emailBroadcastService.emailAllUsersResourceCreated(resource);
            }
        } catch (RuntimeException ex) {
            log.warn("Failed to broadcast resource-created email for resourceId={}", resource.getId(), ex);
        }
    }

    /**
     * In-app notification for every admin when a user submits a new booking request.
     */
    public void notifyAdminsNewBookingRequest(Booking booking) {
        if (booking == null || booking.getId() == null) {
            return;
        }
        List<User> admins = userRepository.findByRolesContaining(Roles.ADMIN);
        if (admins == null || admins.isEmpty()) {
            return;
        }
        Instant now = Instant.now();
        String requester = safe(booking.getUserName());
        String title = "New booking request";
        String message = "New booking from " + requester + " for " + safe(booking.getResourceName())
                + " on " + (booking.getDate() == null ? "?" : booking.getDate().toString())
                + " " + formatTimeWindow(booking);

        List<Notification> batch = new ArrayList<>();
        for (User admin : admins) {
            if (admin == null || admin.getId() == null) {
                continue;
            }
            if (!isInAppEnabled(admin.getId())) {
                continue;
            }
            Notification n = new Notification();
            n.setUserId(admin.getId());
            n.setType(TYPE_BOOKING_REQUESTED);
            n.setTitle(title);
            n.setMessage(message);
            n.setResourceId(booking.getResourceId());
            n.setBookingId(booking.getId());
            n.setCreatedAt(now);
            n.setRead(false);
            batch.add(n);
        }
        if (!batch.isEmpty()) {
            notificationRepository.saveAll(batch);
        }
    }

    /**
     * In-app notification to the booking owner and optional email when an admin approves the booking.
     */
    public void notifyLecturerBookingApproved(Booking booking) {
        if (booking == null || booking.getId() == null || booking.getUserId() == null) {
            return;
        }
        Instant now = Instant.now();
        String title = "Booking approved";
        String message = "Your booking for " + safe(booking.getResourceName()) + " on "
                + (booking.getDate() == null ? "?" : booking.getDate().toString())
                + " " + formatTimeWindow(booking) + " was approved.";

        if (isInAppEnabled(booking.getUserId())) {
            Notification n = new Notification();
            n.setUserId(booking.getUserId());
            n.setType(TYPE_BOOKING_APPROVED);
            n.setTitle(title);
            n.setMessage(message);
            n.setResourceId(booking.getResourceId());
            n.setBookingId(booking.getId());
            n.setCreatedAt(now);
            n.setRead(false);
            notificationRepository.save(n);
        }

        try {
            if (emailBroadcastService != null) {
                emailBroadcastService.emailLecturerBookingDecision(booking, true);
            }
        } catch (RuntimeException ex) {
            log.warn("Failed to send approval email for bookingId={}", booking.getId(), ex);
        }
    }

    /**
     * In-app notification and optional email to every manager when a new maintenance ticket is
     * submitted. Skips the ticket creator if they are also a manager (e.g. lecturer+manager) so
     * they are not notified about their own report.
     */
    public void notifyManagersNewTicketSubmitted(Ticket ticket) {
        if (ticket == null || ticket.getId() == null) {
            return;
        }
        try {
            notifyManagersNewTicketSubmittedInternal(ticket);
        } catch (RuntimeException ex) {
            log.warn("Failed to deliver new-ticket notifications to managers for ticketId={}", ticket.getId(), ex);
        }
    }

    private void notifyManagersNewTicketSubmittedInternal(Ticket ticket) {
        List<User> allManagers = userRepository.findByRolesContaining(Roles.MANAGER);
        if (allManagers == null || allManagers.isEmpty()) {
            return;
        }
        String createdBy = ticket.getCreatedBy();
        List<User> targets = new ArrayList<>();
        for (User m : allManagers) {
            if (m == null || m.getId() == null) {
                continue;
            }
            if (createdBy != null && createdBy.equals(m.getId())) {
                continue;
            }
            targets.add(m);
        }
        if (targets.isEmpty()) {
            return;
        }

        Instant now = Instant.now();
        String requester = safe(ticket.getCreatedByName());
        String title = "New maintenance ticket";
        String message = requester + " reported an issue: " + safe(ticket.getCategory())
                + " at " + safe(ticket.getResourceName())
                + " (" + (ticket.getPriority() == null ? "?" : ticket.getPriority().name()) + ").";

        List<Notification> batch = new ArrayList<>();
        for (User manager : targets) {
            if (!isInAppEnabled(manager.getId())) {
                continue;
            }
            Notification n = new Notification();
            n.setUserId(manager.getId());
            n.setType(TYPE_TICKET_SUBMITTED);
            n.setTitle(title);
            n.setMessage(message);
            n.setResourceId(ticket.getResourceId());
            n.setTicketId(ticket.getId());
            n.setCreatedAt(now);
            n.setRead(false);
            batch.add(n);
        }
        if (!batch.isEmpty()) {
            notificationRepository.saveAll(batch);
        }

        try {
            if (emailBroadcastService != null) {
                emailBroadcastService.emailManagersNewTicket(ticket, targets);
            }
        } catch (RuntimeException ex) {
            log.warn("Failed to email managers for new ticketId={}", ticket.getId(), ex);
        }
    }

    /**
     * In-app notification for the assigned technician, or for all technicians if unassigned, when a manager
     * approves an OPEN ticket (status is now IN_PROGRESS). Does not send email—approval emails are sent only
     * to lecturers via {@link #notifyLecturerTicketApprovedByManager}.
     */
    public void notifyTechniciansTicketApprovedByManager(Ticket ticket) {
        if (ticket == null || ticket.getId() == null) {
            return;
        }
        try {
            notifyTechniciansTicketApprovedByManagerInternal(ticket);
        } catch (RuntimeException ex) {
            log.warn("Failed to deliver ticket-approved notifications for ticketId={}", ticket.getId(), ex);
        }
    }

    /**
     * Email only to the assigned technician when a manager or admin assigns a ticket
     * (see {@link com.sliitpaf.campuscore.service.TicketService#assign}). No in-app notification.
     */
    public void notifyTechnicianTicketAssigned(Ticket ticket, User technician) {
        if (ticket == null || ticket.getId() == null || technician == null || technician.getId() == null) {
            return;
        }
        try {
            if (emailBroadcastService != null) {
                if (isEmailEnabled(technician.getId())) {
                    emailBroadcastService.emailTechnicianTicketAssigned(ticket, technician);
                }
            }
        } catch (RuntimeException ex) {
            log.warn("Failed to send assignment email for ticketId={} technicianId={}", ticket.getId(), technician.getId(), ex);
        }
    }

    /**
     * In-app notification and email to the lecturer (reporter with role {@code LECTURE}) when a manager
     * approves the ticket. Emails for this approval step are not sent to technicians—only lecturers.
     */
    public void notifyLecturerTicketApprovedByManager(Ticket ticket) {
        if (ticket == null || ticket.getId() == null) {
            return;
        }
        String createdBy = ticket.getCreatedBy();
        if (createdBy == null || createdBy.isBlank()) {
            return;
        }
        try {
            User reporter = userRepository.findById(createdBy.trim()).orElse(null);
            if (reporter == null) {
                return;
            }
            if (!userHasRole(reporter, Roles.LECTURE)) {
                return;
            }

            Instant now = Instant.now();
            String title = "Your maintenance request was approved";
            boolean selfAssigned = ticket.getAssignedTo() != null && ticket.getAssignedTo().equals(reporter.getId());
            String message = "A manager approved your report for " + safe(ticket.getResourceName()) + " ("
                    + safe(ticket.getCategory()) + "). The request is now in progress."
                    + (selfAssigned
                            ? " You are the assigned technician."
                            : (ticket.getAssignedToName() != null && !ticket.getAssignedToName().isBlank()
                                    ? " Assigned technician: " + safe(ticket.getAssignedToName()) + "."
                                    : ""));

            if (isInAppEnabled(reporter.getId())) {
                Notification n = new Notification();
                n.setUserId(reporter.getId());
                n.setType(TYPE_TICKET_APPROVED_BY_MANAGER);
                n.setTitle(title);
                n.setMessage(message);
                n.setResourceId(ticket.getResourceId());
                n.setTicketId(ticket.getId());
                n.setCreatedAt(now);
                n.setRead(false);
                notificationRepository.save(n);
            }

            if (emailBroadcastService != null) {
                if (isEmailEnabled(reporter.getId())) {
                    emailBroadcastService.emailLecturerTicketApprovedByManager(ticket, reporter);
                }
            }
        } catch (RuntimeException ex) {
            log.warn("Failed to deliver lecturer approval notification for ticketId={}", ticket.getId(), ex);
        }
    }

    /**
     * In-app notification and email to all managers, and to the LECTURE reporter, when a technician sets the
     * ticket to {@link com.sliitpaf.campuscore.domain.Ticket.Status#RESOLVED}. Managers who are the reporter
     * receive a single reporter-style message. No duplicate if the reporter resolved their own ticket.
     */
    public void notifyTicketResolvedByTechnician(Ticket ticket, String technicianUserId) {
        if (ticket == null || ticket.getId() == null || technicianUserId == null || technicianUserId.isBlank()) {
            return;
        }
        try {
            String techName = userRepository.findById(technicianUserId.trim())
                    .map(User::getName)
                    .orElse("A technician");
            String repId = ticket.getCreatedBy() == null ? null : ticket.getCreatedBy().trim();
            boolean skipReporter = repId != null && repId.equals(technicianUserId.trim());
            Instant now = Instant.now();
            String titleManager = "Ticket marked resolved";
            String bodyManager = "Technician " + safe(techName) + " marked resolved: " + safe(ticket.getResourceName())
                    + " (" + safe(ticket.getCategory()) + ").";
            String titleLecturer = "Your maintenance request was resolved";
            String bodyLecturer = safe(techName) + " marked your request resolved for " + safe(ticket.getResourceName())
                    + " (" + safe(ticket.getCategory()) + ").";

            User reporterPre =
                    (repId != null && !repId.isBlank()) ? userRepository.findById(repId).orElse(null) : null;
            boolean repIsLecturer = reporterPre != null && userHasRole(reporterPre, Roles.LECTURE);

            List<Notification> batch = new ArrayList<>();
            List<User> managers = userRepository.findByRolesContaining(Roles.MANAGER);
            if (managers != null) {
                for (User m : managers) {
                    if (m == null || m.getId() == null) {
                        continue;
                    }
                    if (repId != null
                            && m.getId().equals(repId)
                            && repIsLecturer
                            && !skipReporter) {
                        continue;
                    }
                    if (!isInAppEnabled(m.getId())) {
                        continue;
                    }
                    Notification n = new Notification();
                    n.setUserId(m.getId());
                    n.setType(TYPE_TICKET_RESOLVED_BY_TECHNICIAN);
                    n.setTitle(titleManager);
                    n.setMessage(bodyManager);
                    n.setResourceId(ticket.getResourceId());
                    n.setTicketId(ticket.getId());
                    n.setCreatedAt(now);
                    n.setRead(false);
                    batch.add(n);
                }
            }
            if (!batch.isEmpty()) {
                notificationRepository.saveAll(batch);
            }
            if (emailBroadcastService != null) {
                if (managers != null) {
                    for (User m : managers) {
                        if (m == null || m.getId() == null) {
                            continue;
                        }
                        if (repId != null
                                && m.getId().equals(repId)
                                && repIsLecturer
                                && !skipReporter) {
                            continue;
                        }
                        if (isEmailEnabled(m.getId())) {
                            emailBroadcastService.emailManagerTicketResolved(ticket, m, techName);
                        }
                    }
                }
            }
            if (skipReporter || repId == null || repId.isBlank() || reporterPre == null || !repIsLecturer) {
                return;
            }
            User reporter = reporterPre;
            if (isInAppEnabled(reporter.getId())) {
                Notification nr = new Notification();
                nr.setUserId(reporter.getId());
                nr.setType(TYPE_TICKET_RESOLVED_BY_TECHNICIAN);
                nr.setTitle(titleLecturer);
                nr.setMessage(bodyLecturer);
                nr.setResourceId(ticket.getResourceId());
                nr.setTicketId(ticket.getId());
                nr.setCreatedAt(now);
                nr.setRead(false);
                notificationRepository.save(nr);
            }
            if (emailBroadcastService != null) {
                if (isEmailEnabled(reporter.getId())) {
                    emailBroadcastService.emailLecturerTicketResolved(ticket, reporter, techName);
                }
            }
        } catch (RuntimeException ex) {
            log.warn("Failed to deliver ticket-resolved notifications for ticketId={}", ticket.getId(), ex);
        }
    }

    private void notifyTechniciansTicketApprovedByManagerInternal(Ticket ticket) {
        List<User> targets = new ArrayList<>();
        String assignedId = ticket.getAssignedTo();
        if (assignedId != null && !assignedId.isBlank()) {
            userRepository.findById(assignedId.trim()).ifPresent(targets::add);
        }
        if (targets.isEmpty()) {
            List<User> allTech = userRepository.findByRolesContaining(Roles.TECHNICIAN);
            if (allTech != null) {
                for (User u : allTech) {
                    if (u != null && u.getId() != null) {
                        targets.add(u);
                    }
                }
            }
        }
        String createdBy = ticket.getCreatedBy();
        if (createdBy != null && !createdBy.isBlank() && assignedId != null
                && !assignedId.isBlank() && createdBy.equals(assignedId.trim())) {
            targets.removeIf(u -> u != null && u.getId() != null && u.getId().equals(createdBy));
        }
        if (targets.isEmpty()) {
            return;
        }

        Instant now = Instant.now();
        String title = "Maintenance ticket approved";
        String message = buildTicketApprovedMessage(ticket);

        List<Notification> batch = new ArrayList<>();
        for (User user : targets) {
            if (user == null || user.getId() == null) {
                continue;
            }
            if (!isInAppEnabled(user.getId())) {
                continue;
            }
            Notification n = new Notification();
            n.setUserId(user.getId());
            n.setType(TYPE_TICKET_APPROVED_BY_MANAGER);
            n.setTitle(title);
            n.setMessage(message);
            n.setResourceId(ticket.getResourceId());
            n.setTicketId(ticket.getId());
            n.setCreatedAt(now);
            n.setRead(false);
            batch.add(n);
        }
        if (!batch.isEmpty()) {
            notificationRepository.saveAll(batch);
        }
        // Approval emails go only to lecturers (see {@link #notifyLecturerTicketApprovedByManager}), not technicians.
    }

    /**
     * In-app notification to the booking owner and optional email when an admin rejects the booking.
     */
    public void notifyLecturerBookingRejected(Booking booking) {
        if (booking == null || booking.getId() == null || booking.getUserId() == null) {
            return;
        }
        Instant now = Instant.now();
        String title = "Booking rejected";
        String message = "Your booking for " + safe(booking.getResourceName()) + " on "
                + (booking.getDate() == null ? "?" : booking.getDate().toString())
                + " " + formatTimeWindow(booking) + " was rejected.";
        if (booking.getRejectionReason() != null && !booking.getRejectionReason().isBlank()) {
            message += " Reason: " + booking.getRejectionReason();
        }

        if (isInAppEnabled(booking.getUserId())) {
            Notification n = new Notification();
            n.setUserId(booking.getUserId());
            n.setType(TYPE_BOOKING_REJECTED);
            n.setTitle(title);
            n.setMessage(message);
            n.setResourceId(booking.getResourceId());
            n.setBookingId(booking.getId());
            n.setCreatedAt(now);
            n.setRead(false);
            notificationRepository.save(n);
        }

        try {
            if (emailBroadcastService != null) {
                emailBroadcastService.emailLecturerBookingDecision(booking, false);
            }
        } catch (RuntimeException ex) {
            log.warn("Failed to send rejection email for bookingId={}", booking.getId(), ex);
        }
    }

    /** Paged fetch for {@code NotificationController}: descending by {@code createdAt}, max 200 rows. */
    public List<NotificationResponseDTO> getNotificationsForUser(String userId, int limit) {
        int safeLimit = (limit <= 0) ? 20 : Math.min(limit, 200);
        List<Notification> items = notificationRepository
                .findByUserId(userId, PageRequest.of(0, safeLimit, Sort.by(Sort.Direction.DESC, "createdAt")))
                .getContent();

        List<NotificationResponseDTO> out = new ArrayList<>(items.size());
        for (Notification n : items) {
            out.add(toDto(n));
        }
        return out;
    }

    /** Supports the unread badge; counts rows with {@code read == false} for this user. */
    public long getUnreadCountForUser(String userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    /** Idempotent for already-read rows; no-op if the id is missing or not owned by {@code userId}. */
    public void markAsRead(String userId, String notificationId) {
        if (notificationId == null || notificationId.isBlank()) {
            return;
        }

        Notification n = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElse(null);
        if (n == null) {
            return;
        }

        if (!n.isRead()) {
            n.setRead(true);
            n.setReadAt(Instant.now());
            notificationRepository.save(n);
        }
    }

    /** Deletes only if {@code findByIdAndUserId} matches — prevents cross-user deletion. */
    public void deleteForUser(String userId, String notificationId) {
        if (notificationId == null || notificationId.isBlank()) {
            return;
        }
        Optional<Notification> n = notificationRepository.findByIdAndUserId(notificationId, userId);
        n.ifPresent(notificationRepository::delete);
    }

    /** Maps domain entity to API shape (ISO-8601 strings for timestamps). */
    private static NotificationResponseDTO toDto(Notification n) {
        NotificationResponseDTO dto = new NotificationResponseDTO();
        dto.setId(n.getId());
        dto.setType(n.getType());
        dto.setTitle(n.getTitle());
        dto.setMessage(n.getMessage());
        dto.setResourceId(n.getResourceId());
        dto.setBookingId(n.getBookingId());
        dto.setTicketId(n.getTicketId());
        dto.setCreatedAt(n.getCreatedAt() == null ? null : n.getCreatedAt().toString());
        dto.setRead(n.isRead());
        dto.setReadAt(n.getReadAt() == null ? null : n.getReadAt().toString());
        return dto;
    }

    private static String formatTimeWindow(Booking booking) {
        if (booking.getStartTime() == null || booking.getEndTime() == null) {
            return "";
        }
        return booking.getStartTime() + "–" + booking.getEndTime();
    }

    private boolean isInAppEnabled(String userId) {
        if (notificationPreferenceService == null) {
            return true;
        }
        return notificationPreferenceService.isInAppEnabled(userId);
    }

    private boolean isEmailEnabled(String userId) {
        if (notificationPreferenceService == null) {
            return true;
        }
        return notificationPreferenceService.isEmailEnabled(userId);
    }

    private static String safe(String value) {
        return (value == null) ? "" : value;
    }

    private static boolean userHasRole(User u, String role) {
        if (u == null || u.getRoles() == null || role == null) {
            return false;
        }
        for (String r : u.getRoles()) {
            if (role.equals(Roles.normalize(r))) {
                return true;
            }
        }
        return false;
    }

    private static String buildTicketApprovedMessage(Ticket ticket) {
        StringBuilder sb = new StringBuilder();
        sb.append("A manager approved this request; status is now IN_PROGRESS.\n");
        sb.append("Ticket ID: ").append(safe(ticket.getId())).append("\n");
        sb.append("Resource: ").append(safe(ticket.getResourceName())).append("\n");
        sb.append("Category: ").append(safe(ticket.getCategory())).append("\n");
        sb.append("Priority: ")
                .append(ticket.getPriority() == null ? "" : ticket.getPriority().name())
                .append("\n");
        sb.append("Reported by: ").append(safe(ticket.getCreatedByName())).append("\n");
        if (ticket.getAssignedTo() != null && !ticket.getAssignedTo().isBlank()) {
            sb.append("Assigned to: ").append(safe(ticket.getAssignedToName())).append("\n");
        } else {
            sb.append("Assigned: (none — notified all technicians)\n");
        }
        sb.append("\nDescription:\n");
        sb.append(truncate(safe(ticket.getDescription()), 2_000));
        return sb.toString();
    }

    private static String truncate(String s, int max) {
        if (s == null) {
            return "";
        }
        if (s.length() <= max) {
            return s;
        }
        return s.substring(0, max) + "\n…(truncated)";
    }
}
