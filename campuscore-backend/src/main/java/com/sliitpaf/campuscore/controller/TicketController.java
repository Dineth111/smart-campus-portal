package com.sliitpaf.campuscore.controller;

import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.sliitpaf.campuscore.domain.Ticket;
import com.sliitpaf.campuscore.dto.ticket.TechnicianOptionResponse;
import com.sliitpaf.campuscore.dto.ticket.TicketAssignRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketManagerApprovalRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketCommentRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketCommentResponse;
import com.sliitpaf.campuscore.dto.ticket.TicketCreateRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketResolutionRequest;
import com.sliitpaf.campuscore.dto.ticket.TicketResponse;
import com.sliitpaf.campuscore.dto.ticket.TicketStatusUpdateRequest;
import com.sliitpaf.campuscore.security.CurrentUserHelper;
import com.sliitpaf.campuscore.service.TicketService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {

    private final TicketService ticketService;
    private final CurrentUserHelper currentUserHelper;

    public TicketController(TicketService ticketService, CurrentUserHelper currentUserHelper) {
        this.ticketService = ticketService;
        this.currentUserHelper = currentUserHelper;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> createJson(@Valid @RequestBody TicketCreateRequest req) {
        String uid = currentUserHelper.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(ticketService.create(req, null, uid));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> createMultipart(
            @RequestPart("data") @Valid TicketCreateRequest req,
            @RequestPart(value = "images", required = false) List<MultipartFile> images) {
        String uid = currentUserHelper.getCurrentUserId();
        List<MultipartFile> list = images == null ? List.of() : images;
        return ResponseEntity.status(HttpStatus.CREATED).body(ticketService.create(req, list, uid));
    }

    @PostMapping(value = "/form", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> createForm(
            @RequestParam String resourceId,
            @RequestParam String category,
            @RequestParam String description,
            @RequestParam(value = "priority", required = false) String priority,
            @RequestParam(value = "images", required = false) List<MultipartFile> images) {
        TicketCreateRequest req = new TicketCreateRequest();
        req.setResourceId(resourceId);
        req.setCategory(category);
        req.setDescription(description);
        if (StringUtils.hasText(priority)) {
            String p = priority.trim().toUpperCase();
            try {
                req.setPriority(Ticket.Priority.valueOf(p));
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("Invalid priority: " + priority);
            }
        }
        String uid = currentUserHelper.getCurrentUserId();
        List<MultipartFile> list = images == null ? List.of() : images;
        return ResponseEntity.status(HttpStatus.CREATED).body(ticketService.create(req, list, uid));
    }

    @GetMapping("/my")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<TicketResponse>> getMine() {
        return ResponseEntity.ok(ticketService.listMine(currentUserHelper.getCurrentUserId()));
    }

    @GetMapping("/assigned-to-me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<TicketResponse>> assignedToMe(
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(
                ticketService.listAssignedToMe(currentUserHelper.getCurrentUserId(), status));
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<TicketResponse>> listAll(@RequestParam(required = false) String status) {
        return ResponseEntity.ok(ticketService.listAllForStaff(status, currentUserHelper.getCurrentUserId()));
    }

    @GetMapping("/technicians")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<TechnicianOptionResponse>> technicians() {
        return ResponseEntity.ok(ticketService.listTechnicians(currentUserHelper.getCurrentUserId()));
    }

    /**
     * Must be registered before <code>GET /{id}</code> so path segments are not captured as a ticket id
     * (e.g. <code>.../attachments/...</code> is not mis-resolved in edge deployments).
     */
    @GetMapping("/{ticketId}/attachments/{attachmentId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Resource> downloadAttachment(
            @PathVariable String ticketId, @PathVariable String attachmentId) {
        var file = ticketService.getAttachmentFileWithMeta(
            ticketId, attachmentId, currentUserHelper.getCurrentUserId());
        HttpHeaders h = new HttpHeaders();
        h.setContentType(file.mediaType());
        h.setContentDisposition(
            ContentDisposition.builder("inline").filename(file.filename(), StandardCharsets.UTF_8).build());
        return new ResponseEntity<>(file.resource(), h, HttpStatus.OK);
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> getOne(@PathVariable String id) {
        return ResponseEntity.ok(ticketService.getById(id, currentUserHelper.getCurrentUserId()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> deleteOne(@PathVariable String id) {
        ticketService.deleteById(id, currentUserHelper.getCurrentUserId());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> updateStatus(
            @PathVariable String id, @Valid @RequestBody TicketStatusUpdateRequest req) {
        return ResponseEntity.ok(ticketService.updateStatus(id, req, currentUserHelper.getCurrentUserId()));
    }

    @PutMapping("/{id}/resolution")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> updateResolution(
            @PathVariable String id, @Valid @RequestBody TicketResolutionRequest req) {
        return ResponseEntity.ok(ticketService.updateResolution(id, req, currentUserHelper.getCurrentUserId()));
    }

    @PutMapping("/{id}/assign")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> assign(@PathVariable String id, @Valid @RequestBody TicketAssignRequest req) {
        return ResponseEntity.ok(ticketService.assign(id, req, currentUserHelper.getCurrentUserId()));
    }

    @PostMapping("/{id}/manager-approval")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketResponse> managerApproval(
            @PathVariable String id, @Valid @RequestBody TicketManagerApprovalRequest req) {
        return ResponseEntity.ok(
            ticketService.applyManagerApproval(id, req, currentUserHelper.getCurrentUserId()));
    }

    @GetMapping("/{id}/comments")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<TicketCommentResponse>> listComments(@PathVariable String id) {
        return ResponseEntity.ok(ticketService.listComments(id, currentUserHelper.getCurrentUserId()));
    }

    @PostMapping("/{id}/comments")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<TicketCommentResponse> addComment(
            @PathVariable String id, @Valid @RequestBody TicketCommentRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ticketService.addComment(id, req, currentUserHelper.getCurrentUserId()));
    }
}
