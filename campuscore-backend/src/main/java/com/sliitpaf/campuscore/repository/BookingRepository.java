package com.sliitpaf.campuscore.repository;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import org.springframework.data.mongodb.repository.MongoRepository;

import com.sliitpaf.campuscore.domain.Booking;

public interface BookingRepository extends MongoRepository<Booking, String> {

    List<Booking> findByUserId(String userId);

    List<Booking> findByResourceIdAndDateAndStatusNot(String resourceId, LocalDate date, Booking.Status status);

    // Overlap rule: existing.start < newEnd AND existing.end > newStart
    boolean existsByResourceIdAndDateAndStatusInAndStartTimeLessThanAndEndTimeGreaterThan(
            String resourceId,
            LocalDate date,
            List<Booking.Status> statuses,
            LocalTime endTime,
            LocalTime startTime);
}
