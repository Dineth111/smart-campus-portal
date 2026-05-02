package com.sliitpaf.campuscore.service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.domain.Booking;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.domain.Ticket;
import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.UserRepository;

@Service
public class EmailBroadcastService {

    private static final Logger log = LoggerFactory.getLogger(EmailBroadcastService.class);

    private final JavaMailSender mailSender;
    private final UserRepository userRepository;
    private final NotificationPreferenceService notificationPreferenceService;
    private final boolean enabled;
    private final String fromAddress;
    private final boolean useBcc;
    private final int bccBatchSize;

    public EmailBroadcastService(
            JavaMailSender mailSender,
            UserRepository userRepository,
            NotificationPreferenceService notificationPreferenceService,
            @Value("${app.notifications.email.enabled:false}") boolean enabled,
            @Value("${app.notifications.email.from:}") String fromAddress,
            @Value("${app.notifications.email.use-bcc:true}") boolean useBcc,
            @Value("${app.notifications.email.bcc-batch-size:50}") int bccBatchSize,
            @Value("${spring.mail.username:}") String springMailUsername) {
        this.mailSender = mailSender;
        this.userRepository = userRepository;
        this.notificationPreferenceService = notificationPreferenceService;
        this.enabled = enabled;
        this.useBcc = useBcc;
        this.bccBatchSize = Math.max(1, Math.min(200, bccBatchSize));

        String from = (fromAddress == null || fromAddress.isBlank()) ? springMailUsername : fromAddress;
        this.fromAddress = (from == null) ? "" : from;
    }

    @Async
    public void emailAllUsersResourceCreated(Resource resource) {
        if (!enabled) {
            return;
        }
        if (resource == null || resource.getId() == null) {
            return;
        }

        List<User> users = userRepository.findAll();
        if (users.isEmpty()) {
            return;
        }

        Set<String> recipients = new LinkedHashSet<>();
        for (User user : users) {
            if (user == null) {
                continue;
            }
            if (!isEmailEnabled(user.getId())) {
                continue;
            }
            String to = user.getEmail();
            if (to == null || to.isBlank()) {
                continue;
            }
            recipients.add(to);
        }

        if (recipients.isEmpty()) {
            return;
        }

        String subject = "New resource added: " + safe(resource.getName());
        String body = buildBody(resource);

        if (useBcc) {
            sendInBccBatches(new ArrayList<>(recipients), subject, body, resource.getId());
        } else {
            sendIndividually(new ArrayList<>(recipients), subject, body, resource.getId());
        }
    }

    private void sendInBccBatches(List<String> recipients, String subject, String body, String resourceId) {
        String toAddress = (!fromAddress.isBlank()) ? fromAddress : (recipients.isEmpty() ? "" : recipients.get(0));

        int sent = 0;
        int batches = 0;
        for (int i = 0; i < recipients.size(); i += bccBatchSize) {
            List<String> batch = recipients.subList(i, Math.min(recipients.size(), i + bccBatchSize));
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                if (!fromAddress.isBlank()) {
                    msg.setFrom(fromAddress);
                }
                msg.setTo(toAddress);
                msg.setBcc(batch.toArray(String[]::new));
                msg.setSubject(subject);
                msg.setText(body);
                mailSender.send(msg);
                sent += batch.size();
                batches++;
            } catch (RuntimeException ex) {
                log.warn("Failed to send resource-created email batch starting at index {}", i, ex);
            }
        }

        log.info("Resource-created email (bcc) sent to {}/{} recipients in {} batches for resourceId={}",
                sent, recipients.size(), batches, resourceId);
    }

    private void sendIndividually(List<String> recipients, String subject, String body, String resourceId) {
        int sent = 0;
        for (String to : recipients) {
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                if (!fromAddress.isBlank()) {
                    msg.setFrom(fromAddress);
                }
                msg.setTo(to);
                msg.setSubject(subject);
                msg.setText(body);
                mailSender.send(msg);
                sent++;
            } catch (RuntimeException ex) {
                log.warn("Failed to send resource-created email to {}", to, ex);
            }
        }

        log.info("Resource-created email (single) sent to {}/{} recipients for resourceId={}", sent, recipients.size(), resourceId);
    }

    /**
     * Notifies the booking requester (lecturer) by email when an admin approves or rejects the booking.
     */
    @Async
    public void emailLecturerBookingDecision(Booking booking, boolean approved) {
        if (!enabled) {
            return;
        }
        if (booking == null || booking.getId() == null || booking.getUserId() == null) {
            return;
        }
        User requester = userRepository.findById(booking.getUserId()).orElse(null);
        if (requester == null) {
            return;
        }
        if (!isEmailEnabled(requester.getId())) {
            return;
        }
        String to = requester.getEmail();
        if (to == null || to.isBlank()) {
            return;
        }

        String subject = approved
                ? "Booking approved: " + safe(booking.getResourceName())
                : "Booking rejected: " + safe(booking.getResourceName());
        String body = buildBookingDecisionBody(booking, requester, approved);

        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            if (!fromAddress.isBlank()) {
                msg.setFrom(fromAddress);
            }
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
            log.info("Booking-decision email sent to {} for bookingId={} (approved={})", to, booking.getId(), approved);
        } catch (RuntimeException ex) {
            log.warn("Failed to send booking-decision email to {} for bookingId={}", to, booking.getId(), ex);
        }
    }

    /**
     * Notifies managers by email that a new maintenance ticket was reported (pending review).
     */
    @Async
    public void emailManagersNewTicket(Ticket ticket, List<User> managers) {
        if (!enabled) {
            return;
        }
        if (ticket == null || ticket.getId() == null || managers == null || managers.isEmpty()) {
            return;
        }
        String subject = "New maintenance ticket — " + safe(ticket.getResourceName());
        for (User mgr : managers) {
            if (mgr == null || mgr.getId() == null) {
                continue;
            }
            if (!isEmailEnabled(mgr.getId())) {
                continue;
            }
            String to = mgr.getEmail();
            if (to == null || to.isBlank()) {
                continue;
            }
            String body = buildTicketSubmittedBody(ticket, mgr);
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                if (!fromAddress.isBlank()) {
                    msg.setFrom(fromAddress);
                }
                msg.setTo(to);
                msg.setSubject(subject);
                msg.setText(body);
                mailSender.send(msg);
                log.info("New-ticket email sent to {} for ticketId={}", to, ticket.getId());
            } catch (RuntimeException ex) {
                log.warn("Failed to send new-ticket email to {} for ticketId={}", to, ticket.getId(), ex);
            }
        }
    }

    /**
     * Notifies a technician by email that they were assigned to a maintenance ticket
     * (typically when a manager or admin performs assignment).
     */
    @Async
    public void emailTechnicianTicketAssigned(Ticket ticket, User technician) {
        if (!enabled) {
            return;
        }
        if (ticket == null || ticket.getId() == null || technician == null || technician.getId() == null) {
            return;
        }
        if (!isEmailEnabled(technician.getId())) {
            return;
        }
        // Do not send assignment email to the ticket reporter (e.g. lecturer) — only to a distinct technician.
        String createdBy = ticket.getCreatedBy();
        if (createdBy != null && !createdBy.isBlank() && createdBy.trim().equals(technician.getId())) {
            return;
        }
        String to = technician.getEmail();
        if (to == null || to.isBlank()) {
            return;
        }
        if (createdBy != null && !createdBy.isBlank()) {
            Optional<User> reporter = userRepository.findById(createdBy.trim());
            if (reporter.isPresent()) {
                String rEmail = reporter.get().getEmail();
                if (rEmail != null && !rEmail.isBlank() && to.trim().equalsIgnoreCase(rEmail.trim())) {
                    log.info("Skip ticket-assigned email: would reach ticket reporter (lecturer) mailbox, ticketId={}", ticket.getId());
                    return;
                }
            }
        }
        String subject = "You were assigned a ticket — " + safe(ticket.getResourceName());
        String body = buildTechnicianAssignedBody(ticket, technician);
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            if (!fromAddress.isBlank()) {
                msg.setFrom(fromAddress);
            }
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
            log.info("Ticket-assigned email sent to {} for ticketId={}", to, ticket.getId());
        } catch (RuntimeException ex) {
            log.warn("Failed to send ticket-assigned email to {} for ticketId={}", to, ticket.getId(), ex);
        }
    }

    /**
     * Notifies the ticket reporter by email when a manager approves the ticket. Call only for users with
     * the {@code LECTURE} role (enforced in {@link NotificationService#notifyLecturerTicketApprovedByManager}).
     */
    @Async
    public void emailLecturerTicketApprovedByManager(Ticket ticket, User reporter) {
        if (!enabled) {
            return;
        }
        if (ticket == null || ticket.getId() == null || reporter == null || reporter.getId() == null) {
            return;
        }
        if (!isEmailEnabled(reporter.getId())) {
            return;
        }
        String to = reporter.getEmail();
        if (to == null || to.isBlank()) {
            return;
        }
        String subject = "Maintenance request approved — " + safe(ticket.getResourceName());
        String body = buildLecturerTicketApprovedByManagerBody(ticket, reporter);
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            if (!fromAddress.isBlank()) {
                msg.setFrom(fromAddress);
            }
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
            log.info("Lecturer ticket-approved email sent to {} for ticketId={}", to, ticket.getId());
        } catch (RuntimeException ex) {
            log.warn("Failed to send lecturer ticket-approved email to {} for ticketId={}", to, ticket.getId(), ex);
        }
    }

    @Async
    public void emailManagerTicketResolved(Ticket ticket, User manager, String technicianName) {
        if (!enabled) {
            return;
        }
        if (ticket == null || ticket.getId() == null || manager == null || manager.getId() == null) {
            return;
        }
        if (!isEmailEnabled(manager.getId())) {
            return;
        }
        String to = manager.getEmail();
        if (to == null || to.isBlank()) {
            return;
        }
        String subject = "Maintenance ticket resolved — " + safe(ticket.getResourceName());
        String body = buildManagerTicketResolvedBody(ticket, manager, technicianName);
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            if (!fromAddress.isBlank()) {
                msg.setFrom(fromAddress);
            }
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
            log.info("Manager ticket-resolved email sent to {} for ticketId={}", to, ticket.getId());
        } catch (RuntimeException ex) {
            log.warn("Failed to send manager ticket-resolved email to {} for ticketId={}", to, ticket.getId(), ex);
        }
    }

    @Async
    public void emailLecturerTicketResolved(Ticket ticket, User reporter, String technicianName) {
        if (!enabled) {
            return;
        }
        if (ticket == null || ticket.getId() == null || reporter == null || reporter.getId() == null) {
            return;
        }
        if (!isEmailEnabled(reporter.getId())) {
            return;
        }
        String to = reporter.getEmail();
        if (to == null || to.isBlank()) {
            return;
        }
        String subject = "Your maintenance request was resolved — " + safe(ticket.getResourceName());
        String body = buildLecturerTicketResolvedBody(ticket, reporter, technicianName);
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            if (!fromAddress.isBlank()) {
                msg.setFrom(fromAddress);
            }
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
            log.info("Lecturer ticket-resolved email sent to {} for ticketId={}", to, ticket.getId());
        } catch (RuntimeException ex) {
            log.warn("Failed to send lecturer ticket-resolved email to {} for ticketId={}", to, ticket.getId(), ex);
        }
    }

    private static String buildBody(Resource resource) {
        StringBuilder sb = new StringBuilder();
        sb.append("A new resource was added to the system.\n\n");
        sb.append("Name: ").append(safe(resource.getName())).append("\n");
        sb.append("Type: ").append(safe(resource.getType())).append("\n");
        sb.append("Capacity: ").append(resource.getCapacity()).append("\n");
        sb.append("Location: ").append(safe(resource.getLocation())).append("\n");
        sb.append("Status: ").append(resource.getStatus() == null ? "" : resource.getStatus().name()).append("\n");
        return sb.toString();
    }

    private static String buildBookingDecisionBody(Booking booking, User requester, boolean approved) {
        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(safe(requester.getName())).append(",\n\n");
        if (approved) {
            sb.append("Your booking request has been approved.\n\n");
        } else {
            sb.append("Your booking request has been rejected.\n\n");
        }
        sb.append("Resource: ").append(safe(booking.getResourceName())).append("\n");
        sb.append("Date: ").append(booking.getDate() == null ? "" : booking.getDate().toString()).append("\n");
        sb.append("Time: ")
                .append(booking.getStartTime() == null ? "" : booking.getStartTime().toString())
                .append(" - ")
                .append(booking.getEndTime() == null ? "" : booking.getEndTime().toString())
                .append("\n");
        sb.append("Purpose: ").append(safe(booking.getPurpose())).append("\n");
        if (!approved && booking.getRejectionReason() != null && !booking.getRejectionReason().isBlank()) {
            sb.append("Reason: ").append(booking.getRejectionReason()).append("\n");
        }
        sb.append("\nBooking ID: ").append(safe(booking.getId()));
        return sb.toString();
    }

    private static String buildTicketSubmittedBody(Ticket ticket, User manager) {
        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(safe(manager.getName())).append(",\n\n");
        sb.append("A new maintenance ticket was submitted and needs your attention.\n\n");
        sb.append("Ticket ID: ").append(safe(ticket.getId())).append("\n");
        sb.append("Resource: ").append(safe(ticket.getResourceName())).append("\n");
        sb.append("Category: ").append(safe(ticket.getCategory())).append("\n");
        sb.append("Priority: ")
                .append(ticket.getPriority() == null ? "" : ticket.getPriority().name())
                .append("\n");
        sb.append("Status: ")
                .append(ticket.getStatus() == null ? "" : ticket.getStatus().name())
                .append("\n");
        sb.append("Reported by: ").append(safe(ticket.getCreatedByName())).append("\n");
        sb.append("\nDescription:\n");
        sb.append(safe(ticket.getDescription()));
        return sb.toString();
    }

    private static String buildTechnicianAssignedBody(Ticket ticket, User technician) {
        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(safe(technician.getName())).append(",\n\n");
        sb.append("A maintenance ticket was assigned to you.\n\n");
        sb.append("Ticket ID: ").append(safe(ticket.getId())).append("\n");
        sb.append("Resource: ").append(safe(ticket.getResourceName())).append("\n");
        sb.append("Category: ").append(safe(ticket.getCategory())).append("\n");
        sb.append("Priority: ")
                .append(ticket.getPriority() == null ? "" : ticket.getPriority().name())
                .append("\n");
        sb.append("Status: ")
                .append(ticket.getStatus() == null ? "" : ticket.getStatus().name())
                .append("\n");
        sb.append("Reported by: ").append(safe(ticket.getCreatedByName())).append("\n");
        sb.append("\nDescription:\n");
        sb.append(safe(ticket.getDescription()));
        return sb.toString();
    }

    private static String buildLecturerTicketApprovedByManagerBody(Ticket ticket, User reporter) {
        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(safe(reporter.getName())).append(",\n\n");
        sb.append("A manager has approved your maintenance request. The ticket is now IN_PROGRESS")
                .append(" and work can proceed.\n\n");
        sb.append("Ticket ID: ").append(safe(ticket.getId())).append("\n");
        sb.append("Resource: ").append(safe(ticket.getResourceName())).append("\n");
        sb.append("Category: ").append(safe(ticket.getCategory())).append("\n");
        if (reporter.getId() != null && ticket.getAssignedTo() != null
                && reporter.getId().equals(ticket.getAssignedTo())) {
            sb.append("You are assigned to work on this ticket.\n");
        } else if (ticket.getAssignedToName() != null && !ticket.getAssignedToName().isBlank()) {
            sb.append("Assigned technician: ").append(safe(ticket.getAssignedToName())).append("\n");
        }
        sb.append("\nDescription (your report):\n");
        sb.append(safe(ticket.getDescription()));
        return sb.toString();
    }

    private static String buildManagerTicketResolvedBody(Ticket ticket, User manager, String technicianName) {
        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(safe(manager.getName())).append(",\n\n");
        sb.append("Technician ").append(safe(technicianName)).append(" marked a maintenance ticket as RESOLVED.\n\n");
        sb.append("Ticket ID: ").append(safe(ticket.getId())).append("\n");
        sb.append("Resource: ").append(safe(ticket.getResourceName())).append("\n");
        sb.append("Category: ").append(safe(ticket.getCategory())).append("\n");
        sb.append("Reported by: ").append(safe(ticket.getCreatedByName())).append("\n");
        appendResolutionNotes(sb, ticket);
        return sb.toString();
    }

    private static String buildLecturerTicketResolvedBody(Ticket ticket, User reporter, String technicianName) {
        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(safe(reporter.getName())).append(",\n\n");
        sb.append("Technician ").append(safe(technicianName)).append(" has resolved your maintenance request.\n\n");
        sb.append("Ticket ID: ").append(safe(ticket.getId())).append("\n");
        sb.append("Resource: ").append(safe(ticket.getResourceName())).append("\n");
        sb.append("Category: ").append(safe(ticket.getCategory())).append("\n");
        appendResolutionNotes(sb, ticket);
        sb.append("\nThis was the description you reported:\n");
        sb.append(safe(ticket.getDescription()));
        return sb.toString();
    }

    private static void appendResolutionNotes(StringBuilder sb, Ticket ticket) {
        if (ticket.getResolutionNotes() != null && !ticket.getResolutionNotes().isBlank()) {
            sb.append("\nResolution / notes:\n");
            sb.append(safe(ticket.getResolutionNotes()));
            sb.append("\n");
        }
    }

    private static String safe(String value) {
        return (value == null) ? "" : value;
    }

    private boolean isEmailEnabled(String userId) {
        if (notificationPreferenceService == null) {
            return true;
        }
        return notificationPreferenceService.isEmailEnabled(userId);
    }
}
