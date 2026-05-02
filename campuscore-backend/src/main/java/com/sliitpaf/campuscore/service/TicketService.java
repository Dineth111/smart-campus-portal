package com.sliitpaf.campuscore.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.sliitpaf.campuscore.controller.BadRequestException;
import com.sliitpaf.campuscore.controller.ResourceNotFoundException;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.domain.Ticket;
import com.sliitpaf.campuscore.domain.TicketComment;
import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.dto.ticket.TicketAssignRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketManagerApprovalRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketAttachmentResponse;
import com.sliitpaf.campuscore.dto.ticket.TicketCommentRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketCommentResponse;
import com.sliitpaf.campuscore.dto.ticket.TicketCreateRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketResolutionRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketResponse;
import com.sliitpaf.campuscore.dto.ticket.TicketStatusUpdateRequest;
import com.sliitpaf.campuscore.dto.ticket.TechnicianOptionResponse;
import com.sliitpaf.campuscore.repository.NotificationRepository;
import com.sliitpaf.campuscore.repository.ResourceRepository;
import com.sliitpaf.campuscore.repository.TicketCommentRepository;
import com.sliitpaf.campuscore.repository.TicketRepository;
import com.sliitpaf.campuscore.repository.UserRepository;
import com.sliitpaf.campuscore.security.Roles;

@Service
public class TicketService {

    /**
     * Ticket states visible to technicians for assigned work (manager has approved, work may proceed).
     */
    private static final Set<Ticket.Status> APPROVED_ASSIGNED_STATUSES =
            EnumSet.of(Ticket.Status.IN_PROGRESS, Ticket.Status.RESOLVED, Ticket.Status.CLOSED);

    @Value("${app.ticket.max-attachments:3}")
    private int maxAttachments;

    private final TicketRepository ticketRepository;
    private final TicketCommentRepository ticketCommentRepository;
    private final ResourceRepository resourceRepository;
    private final UserRepository userRepository;
    private final TicketFileStorageService fileStorageService;
    private final NotificationService notificationService;
    private final NotificationRepository notificationRepository;

    public TicketService(
            TicketRepository ticketRepository,
            TicketCommentRepository ticketCommentRepository,
            ResourceRepository resourceRepository,
            UserRepository userRepository,
            TicketFileStorageService fileStorageService,
            NotificationService notificationService,
            NotificationRepository notificationRepository) {
        this.ticketRepository = ticketRepository;
        this.ticketCommentRepository = ticketCommentRepository;
        this.resourceRepository = resourceRepository;
        this.userRepository = userRepository;
        this.fileStorageService = fileStorageService;
        this.notificationService = notificationService;
        this.notificationRepository = notificationRepository;
    }

    public TicketResponse create(TicketCreateRequest req, List<MultipartFile> images, String currentUserId) {
        if (isManagerReadOnlyForTickets(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Manager access is read-only for maintenance tickets");
        }
        if (images != null && images.size() > maxAttachments) {
            throw new BadRequestException("At most " + maxAttachments + " images allowed");
        }
        if (req.getCategory() == null || req.getCategory().isBlank()) {
            throw new BadRequestException("Category is required");
        }
        if (req.getDescription() == null || req.getDescription().isBlank()) {
            throw new BadRequestException("Description is required");
        }
        Resource res = resourceRepository.findById(req.getResourceId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found: " + req.getResourceId()));
        User creator = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + currentUserId));
        Ticket t = new Ticket();
        t.setResourceId(res.getId());
        t.setResourceName(res.getName());
        t.setCategory(req.getCategory().trim());
        t.setDescription(req.getDescription().trim());
        t.setPriority(req.getPriority() == null ? Ticket.Priority.MEDIUM : req.getPriority());
        t.setStatus(Ticket.Status.OPEN);
        t.setCreatedBy(creator.getId());
        t.setCreatedByName(creator.getName());
        Instant now = Instant.now();
        t.setCreatedAt(now);
        t.setUpdatedAt(now);
        Ticket saved = ticketRepository.save(t);
        if (images != null) {
            for (MultipartFile img : images) {
                if (img == null || img.isEmpty()) {
                    continue;
                }
                if (saved.getAttachments().size() >= maxAttachments) {
                    break;
                }
                saved.getAttachments().add(fileStorageService.store(saved.getId(), img));
            }
            if (!saved.getAttachments().isEmpty()) {
                saved = ticketRepository.save(saved);
            }
        }
        notificationService.notifyManagersNewTicketSubmitted(saved);
        return toResponse(saved);
    }

    public TicketResponse getById(String id, String currentUserId) {
        Ticket t = ticketRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + id));
        requireView(t, currentUserId);
        return toResponse(t);
    }

    public List<TicketResponse> listMine(String currentUserId) {
        return ticketRepository.findByCreatedByOrderByCreatedAtDesc(currentUserId).stream()
                .map(this::toResponse)
                .toList();
    }

    public List<TicketResponse> listAssignedToMe(String currentUserId, String status) {
        if (!isTechnician(currentUserId) && !isAdmin(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only technicians and admins can list assigned tickets");
        }
        Ticket.Status subFilter = parseStatusFilter(status);
        return ticketRepository.findByAssignedToOrderByCreatedAtDesc(currentUserId).stream()
                .filter(tix -> tix.getStatus() != null && APPROVED_ASSIGNED_STATUSES.contains(tix.getStatus()))
                .filter(tix -> subFilter == null || tix.getStatus() == subFilter)
                .map(this::toResponse)
                .toList();
    }

    public List<TicketResponse> listAllForStaff(String status, String currentUserId) {
        if (!isTechnician(currentUserId) && !isAdmin(currentUserId) && !isManager(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only staff can list all tickets");
        }
        // Technicians (without admin/manager): only manager-approved work assigned to them.
        if (isTechnician(currentUserId) && !isAdmin(currentUserId) && !isManager(currentUserId)) {
            return listAssignedToMe(currentUserId, status);
        }
        Ticket.Status filter = parseStatusFilter(status);
        return ticketRepository.findAll().stream()
                .filter(tix -> tix.getStatus() != Ticket.Status.DELETED)
                .filter(tix -> filter == null || tix.getStatus() == filter)
                .sorted(Comparator.comparing(Ticket::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toResponse)
                .toList();
    }

    public List<TechnicianOptionResponse> listTechnicians(String currentUserId) {
        if (!isTechnician(currentUserId) && !isAdmin(currentUserId) && !isManager(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only technicians, admins, and managers");
        }
        return userRepository.findByRolesContaining(Roles.TECHNICIAN).stream()
                .map(u -> new TechnicianOptionResponse(u.getId(), u.getName(), u.getEmail()))
                .toList();
    }

    public TicketResponse updateStatus(String id, TicketStatusUpdateRequest req, String currentUserId) {
        if (isManagerReadOnlyForTickets(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Manager access is read-only for maintenance tickets");
        }
        Ticket t = ticketRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + id));
        if (!canChangeStatus(t, currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to update this ticket's status");
        }
        if (t.getStatus() == Ticket.Status.DELETED) {
            throw new BadRequestException("Cannot update a deleted ticket");
        }
        Ticket.Status previous = t.getStatus();
        Ticket.Status next = req.getStatus();
        assertTransition(t.getStatus(), next);
        t.setStatus(next);
        if (req.getResolutionNotes() != null && !req.getResolutionNotes().isBlank()) {
            t.setResolutionNotes(req.getResolutionNotes().trim());
        }
        t.setUpdatedAt(Instant.now());
        Ticket saved = ticketRepository.save(t);
        if (next == Ticket.Status.RESOLVED
                && previous != Ticket.Status.RESOLVED
                && isTechnician(currentUserId)) {
            notificationService.notifyTicketResolvedByTechnician(saved, currentUserId);
        }
        return toResponse(saved);
    }

    public TicketResponse updateResolution(String id, TicketResolutionRequest req, String currentUserId) {
        if (isManagerReadOnlyForTickets(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Manager access is read-only for maintenance tickets");
        }
        Ticket t = ticketRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + id));
        if (!canChangeStatus(t, currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to update this ticket");
        }
        if (t.getStatus() == Ticket.Status.DELETED) {
            throw new BadRequestException("Cannot update a deleted ticket");
        }
        t.setResolutionNotes(req.getResolutionNotes() == null ? null : req.getResolutionNotes().trim());
        t.setUpdatedAt(Instant.now());
        return toResponse(ticketRepository.save(t));
    }

    /**
     * Manager (or admin) approves an OPEN ticket for work (→ IN_PROGRESS) or rejects it (→ REJECTED).
     */
    public TicketResponse applyManagerApproval(
            String id, TicketManagerApprovalRequest req, String currentUserId) {
        if (!isManager(currentUserId) && !isAdmin(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only managers and admins can approve or reject");
        }
        Ticket t = ticketRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + id));
        requireView(t, currentUserId);
        if (t.getStatus() == Ticket.Status.DELETED) {
            throw new BadRequestException("Ticket was deleted");
        }
        if (t.getStatus() != Ticket.Status.OPEN) {
            throw new BadRequestException("Manager approval is only for OPEN tickets");
        }
        if (req.getDecision() == TicketManagerApprovalRequest.Decision.APPROVE) {
            assertTransition(Ticket.Status.OPEN, Ticket.Status.IN_PROGRESS);
            t.setStatus(Ticket.Status.IN_PROGRESS);
        } else {
            assertTransition(Ticket.Status.OPEN, Ticket.Status.REJECTED);
            t.setStatus(Ticket.Status.REJECTED);
        }
        t.setUpdatedAt(Instant.now());
        Ticket saved = ticketRepository.save(t);
        if (req.getDecision() == TicketManagerApprovalRequest.Decision.APPROVE) {
            notificationService.notifyTechniciansTicketApprovedByManager(saved);
            notificationService.notifyLecturerTicketApprovedByManager(saved);
        }
        return toResponse(saved);
    }

    public TicketResponse assign(String id, TicketAssignRequest req, String currentUserId) {
        if (!isTechnician(currentUserId) && !isAdmin(currentUserId) && !isManager(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only technicians, admins, and managers can assign");
        }
        Ticket t = ticketRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + id));
        requireView(t, currentUserId);
        if (t.getStatus() == Ticket.Status.DELETED) {
            throw new BadRequestException("Cannot assign a deleted ticket");
        }
        String previousAssigned = t.getAssignedTo();
        String tid = req.getTechnicianUserId() == null ? "" : req.getTechnicianUserId().trim();
        if (tid.isEmpty()) {
            t.setAssignedTo(null);
            t.setAssignedToName(null);
            t.setUpdatedAt(Instant.now());
            return toResponse(ticketRepository.save(t));
        }
        User tech = userRepository.findById(tid)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + tid));
        if (!userHasRole(tech, Roles.TECHNICIAN)) {
            throw new BadRequestException("User must be a technician");
        }
        t.setAssignedTo(tech.getId());
        t.setAssignedToName(tech.getName());
        t.setUpdatedAt(Instant.now());
        Ticket saved = ticketRepository.save(t);
        if (!Objects.equals(previousAssigned, saved.getAssignedTo())
                && (isManager(currentUserId) || isAdmin(currentUserId))) {
            notificationService.notifyTechnicianTicketAssigned(saved, tech);
        }
        return toResponse(saved);
    }

    public TicketCommentResponse addComment(String ticketId, TicketCommentRequest req, String currentUserId) {
        if (isManagerReadOnlyForTickets(currentUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Manager access is read-only for maintenance tickets");
        }
        Ticket t = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + ticketId));
        requireView(t, currentUserId);
        if (t.getStatus() == Ticket.Status.DELETED) {
            throw new BadRequestException("Cannot comment on a deleted ticket");
        }
        User u = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        TicketComment c = new TicketComment();
        c.setTicketId(ticketId);
        c.setAuthorId(u.getId());
        c.setAuthorName(u.getName());
        c.setBody(req.getBody().trim());
        c.setCreatedAt(Instant.now());
        TicketComment saved = ticketCommentRepository.save(c);
        t.setUpdatedAt(Instant.now());
        ticketRepository.save(t);
        return TicketCommentResponse.from(saved);
    }

    public List<TicketCommentResponse> listComments(String ticketId, String currentUserId) {
        Ticket t = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + ticketId));
        requireView(t, currentUserId);
        return ticketCommentRepository.findByTicketIdOrderByCreatedAtAsc(ticketId).stream()
                .map(TicketCommentResponse::from)
                .toList();
    }

    /**
     * Managers and admins: soft-delete (status → DELETED) so the submitter still sees the row as DELETED.
     * Ticket author: hard delete (removes document, files, comments, notifications).
     */
    public void deleteById(String id, String currentUserId) {
        Ticket t = ticketRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + id));
        boolean staff = isManager(currentUserId) || isAdmin(currentUserId);
        boolean ownTicket = Objects.equals(t.getCreatedBy(), currentUserId);
        if (!staff && !ownTicket) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to delete this ticket");
        }
        requireView(t, currentUserId);
        if (staff) {
            if (t.getStatus() == Ticket.Status.DELETED) {
                return;
            }
            t.setStatus(Ticket.Status.DELETED);
            t.setUpdatedAt(Instant.now());
            ticketRepository.save(t);
            notificationRepository.deleteByTicketId(id);
            return;
        }
        fileStorageService.deleteTicketUploads(id);
        ticketCommentRepository.deleteByTicketId(id);
        notificationRepository.deleteByTicketId(id);
        ticketRepository.delete(t);
    }

    public record TicketAttachmentFile(
            org.springframework.core.io.Resource resource, MediaType mediaType, String filename) {}

    public TicketAttachmentFile getAttachmentFileWithMeta(String ticketId, String attachmentId, String currentUserId) {
        Ticket t = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Ticket not found: " + ticketId));
        requireView(t, currentUserId);
        Ticket.Attachment att = t.getAttachments().stream()
                .filter(a -> attachmentId.equals(a.getId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Attachment not found"));
        org.springframework.core.io.Resource file = fileStorageService.loadAsResource(ticketId, att);
        if (file == null || !file.exists() || !file.isReadable()) {
            throw new ResourceNotFoundException("File missing on server");
        }
        MediaType mediaType;
        try {
            mediaType = MediaType.parseMediaType(
                att.getContentType() == null ? "application/octet-stream" : att.getContentType());
        } catch (IllegalArgumentException e) {
            mediaType = MediaType.APPLICATION_OCTET_STREAM;
        }
        String fn = att.getOriginalFilename() == null ? "image" : att.getOriginalFilename();
        return new TicketAttachmentFile(file, mediaType, fn);
    }

    private static void assertTransition(Ticket.Status from, Ticket.Status to) {
        if (from == to) {
            return;
        }
        Set<Ticket.Status> allowed = switch (from) {
            case OPEN -> EnumSet.of(Ticket.Status.IN_PROGRESS, Ticket.Status.REJECTED);
            case IN_PROGRESS -> EnumSet.of(Ticket.Status.RESOLVED, Ticket.Status.REJECTED);
            case RESOLVED -> EnumSet.of(Ticket.Status.CLOSED);
            case CLOSED, REJECTED, DELETED -> EnumSet.noneOf(Ticket.Status.class);
        };
        if (!allowed.contains(to)) {
            throw new BadRequestException("Invalid status transition: " + from + " -> " + to);
        }
    }

    private void requireView(Ticket t, String userId) {
        if (isAdmin(userId) || isManager(userId)) {
            return;
        }
        if (isTechnician(userId)) {
            if (Objects.equals(userId, t.getCreatedBy())) {
                return;
            }
            if (Objects.equals(userId, t.getAssignedTo())) {
                if (t.getStatus() == null
                        || t.getStatus() == Ticket.Status.OPEN
                        || t.getStatus() == Ticket.Status.REJECTED) {
                    throw new ResponseStatusException(
                            HttpStatus.FORBIDDEN,
                            "This ticket is not available until a manager has approved it for work");
                }
                if (!APPROVED_ASSIGNED_STATUSES.contains(t.getStatus())) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to view this ticket");
                }
                return;
            }
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to view this ticket");
        }
        if (Objects.equals(userId, t.getCreatedBy()) || Objects.equals(userId, t.getAssignedTo())) {
            return;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to view this ticket");
    }

    private boolean canChangeStatus(Ticket t, String userId) {
        if (isAdmin(userId)) {
            return true;
        }
        if (!isTechnician(userId)) {
            return false;
        }
        if (t.getAssignedTo() == null || t.getAssignedTo().isBlank()) {
            return true;
        }
        return Objects.equals(userId, t.getAssignedTo());
    }

    private boolean isAdmin(String userId) {
        return userRepository.findById(userId).map(u -> userHasRole(u, Roles.ADMIN)).orElse(false);
    }

    private boolean isTechnician(String userId) {
        return userRepository.findById(userId).map(u -> userHasRole(u, Roles.TECHNICIAN)).orElse(false);
    }

    private boolean isManager(String userId) {
        return userRepository.findById(userId).map(u -> userHasRole(u, Roles.MANAGER)).orElse(false);
    }

    private boolean isLecturer(String userId) {
        return userRepository.findById(userId).map(u -> userHasRole(u, Roles.LECTURE)).orElse(false);
    }

    /**
     * Pure managers: read-only on tickets. Users who also have LECTURE (incl. lecturer+manager) may report
     * issues and upload photos like any lecturer; those tickets appear for managers on the dashboard.
     */
    private boolean isManagerReadOnlyForTickets(String userId) {
        if (isLecturer(userId)) {
            return false;
        }
        return isManager(userId) && !isAdmin(userId) && !isTechnician(userId);
    }

    private static boolean userHasRole(User u, String role) {
        if (u.getRoles() == null) {
            return false;
        }
        for (String r : u.getRoles()) {
            if (role.equals(Roles.normalize(r))) {
                return true;
            }
        }
        return false;
    }

    private Ticket.Status parseStatusFilter(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        try {
            return Ticket.Status.valueOf(s.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid status: " + s);
        }
    }

    private TicketResponse toResponse(Ticket t) {
        List<TicketAttachmentResponse> atts = t.getAttachments() == null ? List.of()
            : t.getAttachments().stream()
                .map(a -> TicketAttachmentResponse.from(a, t.getId()))
                .collect(Collectors.toList());
        return TicketResponse.builder()
            .id(t.getId())
            .resourceId(t.getResourceId())
            .resourceName(t.getResourceName())
            .category(t.getCategory())
            .description(t.getDescription())
            .priority(t.getPriority())
            .status(t.getStatus())
            .assignedTo(t.getAssignedTo())
            .assignedToName(t.getAssignedToName())
            .createdBy(t.getCreatedBy())
            .createdByName(t.getCreatedByName())
            .resolutionNotes(t.getResolutionNotes())
            .attachments(new ArrayList<>(atts))
            .createdAt(t.getCreatedAt())
            .updatedAt(t.getUpdatedAt())
            .build();
    }
}
