package com.sliitpaf.campuscore.service;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.sliitpaf.campuscore.controller.BadRequestException;
import com.sliitpaf.campuscore.controller.BookingConflictException;
import com.sliitpaf.campuscore.domain.Booking;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.dto.booking.BookingRequestDTO;
import com.sliitpaf.campuscore.dto.booking.BookingResponseDTO;
import com.sliitpaf.campuscore.repository.BookingRepository;
import com.sliitpaf.campuscore.repository.ResourceRepository;
import com.sliitpaf.campuscore.repository.UserRepository;

import static org.mockito.Mockito.*;
import static org.assertj.core.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class BookingServiceTest {

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private ResourceRepository resourceRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private BookingService bookingService;

    @Test
    void createBooking_success() {
        BookingRequestDTO request = new BookingRequestDTO();
        request.setResourceId("resource1");
        request.setDate("2026-04-23");
        request.setStartTime("09:00");
        request.setEndTime("10:00");
        request.setPurpose("Lab session");
        request.setExpectedAttendees(20);

        Resource resource = new Resource();
        resource.setId("resource1");
        resource.setName("Lab A");

        User user = new User();
        user.setId("user1");
        user.setName("John");

        when(bookingRepository.existsByResourceIdAndDateAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                eq("resource1"),
                eq(LocalDate.parse("2026-04-23")),
                anyList(),
                eq(LocalTime.parse("10:00")),
                eq(LocalTime.parse("09:00"))))
                .thenReturn(false);
        when(resourceRepository.findById("resource1")).thenReturn(Optional.of(resource));
        when(userRepository.findById("user1")).thenReturn(Optional.of(user));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0, Booking.class));

        BookingResponseDTO response = bookingService.createBooking(request, "user1");

        assertThat(response).isNotNull();
        assertThat(response.getStatus()).isEqualTo("PENDING");
        assertThat(response.getResourceName()).isEqualTo("Lab A");
    }

    @Test
    void createBooking_conflictThrowsException() {
        BookingRequestDTO request = new BookingRequestDTO();
        request.setResourceId("resource1");
        request.setDate("2026-04-23");
        request.setStartTime("09:00");
        request.setEndTime("10:00");
        request.setPurpose("Lab session");
        request.setExpectedAttendees(15);

        when(bookingRepository.existsByResourceIdAndDateAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
                anyString(),
                any(LocalDate.class),
                anyList(),
                any(LocalTime.class),
                any(LocalTime.class)))
                .thenReturn(true);

        assertThatThrownBy(() -> bookingService.createBooking(request, "user1"))
                .isInstanceOf(BookingConflictException.class)
                .hasMessageContaining("conflict");
    }

    @Test
    void approveBooking_success() {
        Booking booking = new Booking();
        booking.setId("bookingId");
        booking.setStatus(Booking.Status.PENDING);

        User admin = new User();
        admin.setId("admin1");
        admin.setRoles(Set.of("ADMIN"));

        when(bookingRepository.findById("bookingId")).thenReturn(Optional.of(booking));
        when(userRepository.findById("admin1")).thenReturn(Optional.of(admin));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0, Booking.class));

        BookingResponseDTO response = bookingService.approveBooking("bookingId", "admin1");

        assertThat(response).isNotNull();
        assertThat(response.getStatus()).isEqualTo("APPROVED");
    }

    @Test
    void rejectBooking_requiresReason() {
        Booking booking = new Booking();
        booking.setId("bookingId");
        booking.setStatus(Booking.Status.PENDING);

        User admin = new User();
        admin.setId("admin1");
        admin.setRoles(Set.of("ADMIN"));

        when(bookingRepository.findById("bookingId")).thenReturn(Optional.of(booking));
        when(userRepository.findById("admin1")).thenReturn(Optional.of(admin));

        assertThatThrownBy(() -> bookingService.rejectBooking("bookingId", null, "admin1"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void cancelBooking_userCanCancelApproved() {
        Booking booking = new Booking();
        booking.setId("bookingId");
        booking.setUserId("user1");
        booking.setStatus(Booking.Status.APPROVED);

        User user = new User();
        user.setId("user1");
        user.setRoles(Set.of("STUDENT"));

        when(bookingRepository.findById("bookingId")).thenReturn(Optional.of(booking));
        when(userRepository.findById("user1")).thenReturn(Optional.of(user));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0, Booking.class));

        BookingResponseDTO response = bookingService.cancelBooking("bookingId", "user1", null);

        assertThat(response).isNotNull();
        assertThat(response.getStatus()).isEqualTo("CANCELLED");
    }
}
