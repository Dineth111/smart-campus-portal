package com.sliitpaf.campuscore.repository;

import java.util.List;

import org.springframework.data.mongodb.repository.MongoRepository;

import com.sliitpaf.campuscore.domain.Ticket;

public interface TicketRepository extends MongoRepository<Ticket, String> {
    List<Ticket> findByCreatedByOrderByCreatedAtDesc(String createdBy);
    List<Ticket> findByAssignedToOrderByCreatedAtDesc(String assignedTo);
}
