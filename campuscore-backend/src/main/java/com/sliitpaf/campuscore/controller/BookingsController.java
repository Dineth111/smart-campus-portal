package com.sliitpaf.campuscore.controller;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sliitpaf.campuscore.dto.booking.BookingActionDTO;
import com.sliitpaf.campuscore.dto.booking.BookingRequestDTO;
import com.sliitpaf.campuscore.dto.booking.BookingResponseDTO;
import com.sliitpaf.campuscore.security.CurrentUserHelper;
import com.sliitpaf.campuscore.service.BookingService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/bookings")
public class BookingsController {

    private final BookingService bookingService;
    private final CurrentUserHelper currentUserHelper;

    public BookingsController(BookingService bookingService, CurrentUserHelper currentUserHelper) {
        this.bookingService = bookingService;
        this.currentUserHelper = currentUserHelper;
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<BookingResponseDTO> createBooking(@Valid @RequestBody BookingRequestDTO dto) {
        // Any logged-in user can submit booking requests.
        String userId = currentUserHelper.getCurrentUserId();
        BookingResponseDTO created = bookingService.createBooking(dto, userId);
        URI location = URI.create("/api/bookings/" + created.getId());
        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/my")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<List<BookingResponseDTO>> getMyBookings() {
        // Return current user's own bookings.
        String userId = currentUserHelper.getCurrentUserId();
        return ResponseEntity.ok(bookingService.getMyBookings(userId));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<BookingResponseDTO>> getAllBookings(@RequestParam(required = false) String status) {
        // Admin can view all bookings with optional status filter.
        return ResponseEntity.ok(bookingService.getAllBookings(status));
    }

    @PutMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<BookingResponseDTO> approveBooking(@PathVariable String id) {
        // Admin approval endpoint.
        String adminId = currentUserHelper.getCurrentUserId();
        return ResponseEntity.ok(bookingService.approveBooking(id, adminId));
    }

    @PutMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<BookingResponseDTO> rejectBooking(
            @PathVariable String id,
            @RequestBody(required = false) BookingActionDTO action) {
        // Admin rejection endpoint (reason optional).
        String adminId = currentUserHelper.getCurrentUserId();
        String reason = action == null ? null : action.getReason();
        return ResponseEntity.ok(bookingService.rejectBooking(id, reason, adminId));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<BookingResponseDTO> cancelBooking(
            @PathVariable String id,
            @RequestBody(required = false) BookingActionDTO action) {
        // User cancel endpoint (owner/admin rules handled in service).
        String userId = currentUserHelper.getCurrentUserId();
        String reason = action == null ? null : action.getReason();
        return ResponseEntity.ok(bookingService.cancelBooking(id, userId, reason));
    }
}
