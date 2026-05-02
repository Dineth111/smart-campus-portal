package com.sliitpaf.campuscore.controller;

// Used when a booking overlaps with an existing booking slot.
public class BookingConflictException extends RuntimeException {

    public BookingConflictException(String message) {
        super(message);
    }
}
