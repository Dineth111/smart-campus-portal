package com.sliitpaf.campuscore.repository;

import java.util.List;

import org.springframework.data.mongodb.repository.MongoRepository;

import com.sliitpaf.campuscore.domain.TicketComment;

public interface TicketCommentRepository extends MongoRepository<TicketComment, String> {
    List<TicketComment> findByTicketIdOrderByCreatedAtAsc(String ticketId);

    void deleteByTicketId(String ticketId);
}
