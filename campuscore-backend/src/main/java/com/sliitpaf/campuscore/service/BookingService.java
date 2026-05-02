package com.sliitpaf.campuscore.service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.controller.BadRequestException;
import com.sliitpaf.campuscore.controller.BookingConflictException;
import com.sliitpaf.campuscore.controller.ResourceNotFoundException;
import com.sliitpaf.campuscore.domain.Booking;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.dto.booking.BookingRequestDTO;
import com.sliitpaf.campuscore.dto.booking.BookingResponseDTO;
import com.sliitpaf.campuscore.repository.BookingRepository;
import com.sliitpaf.campuscore.repository.ResourceRepository;
import com.sliitpaf.campuscore.repository.UserRepository;
import com.sliitpaf.campuscore.security.Roles;

@Service
public class BookingService {

    private static final Logger log = LoggerFactory.getLogger(BookingService.class);

    private final BookingRepository bookingRepository;
    private final ResourceRepository resourceRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public BookingService(
            BookingRepository bookingRepository,
            ResourceRepository resourceRepository,
            UserRepository userRepository,
            NotificationService notificationService) {
        this.bookingRepository = bookingRepository;
        this.resourceRepository = resourceRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    public BookingResponseDTO createBooking(BookingRequestDTO dto, String userId) {
        // Parse and validate basic schedule input.
        LocalDate date = parseDate(dto.getDate());
        LocalTime startTime = parseTime(dto.getStartTime(), "startTime");
        LocalTime endTime = parseTime(dto.getEndTime(), "endTime");
        validateTimeWindow(startTime, endTime);

        String resourceId = trimToNull(dto.getResourceId());
        if (resourceId == null) {
            throw new BadRequestException("resourceId is required");
        }

        boolean conflict = bookingRepository.existsByResourceIdAndDateAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                resourceId,
                date,
                List.of(Booking.Status.PENDING, Booking.Status.APPROVED),
                endTime,
                startTime);

        if (conflict) {
            throw new BookingConflictException("Scheduling conflict: resource already booked for this time");
        }

        // Enrich booking with resource and user display names.
        Resource resource = resourceRepository.findById(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found: " + resourceId));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + userId));

        Booking booking = new Booking();
        booking.setResourceId(resource.getId());
        booking.setResourceName(resource.getName());
        booking.setUserId(user.getId());
        booking.setUserName(user.getName());
        booking.setDate(date);
        booking.setStartTime(startTime);
        booking.setEndTime(endTime);
        booking.setPurpose(dto.getPurpose());
        booking.setExpectedAttendees(Math.max(1, dto.getExpectedAttendees()));
        booking.setStatus(Booking.Status.PENDING);
        booking.setRejectionReason(null);

        // Keep created/updated timestamps in UTC instant.
        Instant now = Instant.now();
        booking.setCreatedAt(now);
        booking.setUpdatedAt(now);

        Booking saved = bookingRepository.save(booking);
        if (notificationService != null) {
            try {
                notificationService.notifyAdminsNewBookingRequest(saved);
            } catch (RuntimeException ex) {
                log.warn("Failed to create admin notifications for new booking id={}", saved.getId(), ex);
            }
        }
        return toResponse(saved);
    }

    public List<BookingResponseDTO> getMyBookings(String userId) {
        return bookingRepository.findByUserId(userId).stream()
                .sorted(Comparator.comparing(Booking::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toResponse)
                .toList();
    }

    public List<BookingResponseDTO> getAllBookings(String statusFilter) {
        List<Booking> bookings = bookingRepository.findAll();
        Booking.Status status = parseStatusOrNull(statusFilter);

        return bookings.stream()
                .filter(b -> status == null || b.getStatus() == status)
                .sorted(Comparator.comparing(Booking::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(this::toResponse)
                .toList();
    }

    public BookingResponseDTO approveBooking(String bookingId, String adminId) {
        Booking booking = getBookingOrThrow(bookingId);
        // Only admins can approve.
        ensureAdmin(adminId);

        booking.setStatus(Booking.Status.APPROVED);
        booking.setRejectionReason(null);
        booking.setUpdatedAt(Instant.now());

        Booking saved = bookingRepository.save(booking);
        if (notificationService != null) {
            try {
                notificationService.notifyLecturerBookingApproved(saved);
            } catch (RuntimeException ex) {
                log.warn("Failed to notify lecturer of approval for booking id={}", saved.getId(), ex);
            }
        }
        return toResponse(saved);
    }

    public BookingResponseDTO rejectBooking(String bookingId, String reason, String adminId) {
        Booking booking = getBookingOrThrow(bookingId);
        // Only admins can reject.
        ensureAdmin(adminId);
        String note = trimToNull(reason);
        if (note == null) {
            throw new BadRequestException("Reason is required for rejection");
        }

        booking.setStatus(Booking.Status.REJECTED);
        booking.setRejectionReason(note);
        booking.setUpdatedAt(Instant.now());

        Booking saved = bookingRepository.save(booking);
        if (notificationService != null) {
            try {
                notificationService.notifyLecturerBookingRejected(saved);
            } catch (RuntimeException ex) {
                log.warn("Failed to notify lecturer of rejection for booking id={}", saved.getId(), ex);
            }
        }
        return toResponse(saved);
    }

    public BookingResponseDTO cancelBooking(String bookingId, String userId, String reason) {
        Booking booking = getBookingOrThrow(bookingId);

        // Owner or admin can cancel.
        boolean owner = userId != null && userId.equals(booking.getUserId());
        boolean admin = isAdmin(userId);
        if (!owner && !admin) {
            throw new BadRequestException("You are not allowed to cancel this booking");
        }

        // Non-admin users can cancel pending or approved bookings.
        if (!admin && booking.getStatus() != Booking.Status.PENDING && booking.getStatus() != Booking.Status.APPROVED) {
            throw new BadRequestException("You can only cancel PENDING or APPROVED bookings");
        }

        // Admin can cancel pending or already approved bookings.
        if (admin && booking.getStatus() != Booking.Status.PENDING && booking.getStatus() != Booking.Status.APPROVED) {
            throw new BadRequestException("Admin can cancel only PENDING or APPROVED bookings");
        }

        String note = trimToNull(reason);

        booking.setStatus(Booking.Status.CANCELLED);
        booking.setRejectionReason(admin ? note : null);
        booking.setUpdatedAt(Instant.now());

        Booking saved = bookingRepository.save(booking);
        return toResponse(saved);
    }

    private Booking getBookingOrThrow(String bookingId) {
        return bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found: " + bookingId));
    }

    private void ensureAdmin(String userId) {
        if (!isAdmin(userId)) {
            throw new BadRequestException("Admin permission required");
        }
    }

    private boolean isAdmin(String userId) {
        if (userId == null || userId.isBlank()) {
            return false;
        }

        return userRepository.findById(userId)
                .map(User::getRoles)
                .stream()
                .flatMap(java.util.Set::stream)
                .map(Roles::normalize)
                .anyMatch(Roles.ADMIN::equals);
    }

    private BookingResponseDTO toResponse(Booking booking) {
        BookingResponseDTO dto = new BookingResponseDTO();
        dto.setId(booking.getId());
        dto.setResourceId(booking.getResourceId());
        dto.setResourceName(booking.getResourceName());
        dto.setUserId(booking.getUserId());
        dto.setUserName(booking.getUserName());
        dto.setDate(booking.getDate() == null ? null : booking.getDate().toString());
        dto.setStartTime(booking.getStartTime() == null ? null : booking.getStartTime().toString());
        dto.setEndTime(booking.getEndTime() == null ? null : booking.getEndTime().toString());
        dto.setPurpose(booking.getPurpose());
        dto.setExpectedAttendees(booking.getExpectedAttendees());
        dto.setStatus(booking.getStatus() == null ? null : booking.getStatus().name());
        dto.setRejectionReason(booking.getRejectionReason());
        dto.setCreatedAt(booking.getCreatedAt() == null ? null : booking.getCreatedAt().toString());
        dto.setUpdatedAt(booking.getUpdatedAt() == null ? null : booking.getUpdatedAt().toString());
        return dto;
    }

    private LocalDate parseDate(String date) {
        String normalized = trimToNull(date);
        if (normalized == null) {
            throw new BadRequestException("date is required");
        }
        try {
            return LocalDate.parse(normalized);
        } catch (DateTimeParseException ex) {
            throw new BadRequestException("Invalid date format. Expected yyyy-MM-dd", ex);
        }
    }

    private LocalTime parseTime(String value, String field) {
        String normalized = trimToNull(value);
        if (normalized == null) {
            throw new BadRequestException(field + " is required");
        }
        try {
            return LocalTime.parse(normalized);
        } catch (DateTimeParseException ex) {
            throw new BadRequestException("Invalid " + field + " format. Expected HH:mm", ex);
        }
    }

    private void validateTimeWindow(LocalTime startTime, LocalTime endTime) {
        if (!endTime.isAfter(startTime)) {
            throw new BadRequestException("endTime must be after startTime");
        }
    }

    private Booking.Status parseStatusOrNull(String value) {
        String normalized = trimToNull(value);
        if (normalized == null) {
            return null;
        }

        try {
            return Booking.Status.valueOf(normalized.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid booking status: " + value, ex);
        }
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
