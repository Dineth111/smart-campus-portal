package com.sliitpaf.campuscore.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.repository.MongoRepository;

import com.sliitpaf.campuscore.domain.Notification;

/** Spring Data Mongo access for per-user notification rows (see {@code NotificationService}). */
public interface NotificationRepository extends MongoRepository<Notification, String> {

    List<Notification> findByUserId(String userId, Sort sort);

    Page<Notification> findByUserId(String userId, Pageable pageable);

    long countByUserIdAndReadFalse(String userId);

    boolean existsByTypeAndResourceId(String type, String resourceId);

    Optional<Notification> findByIdAndUserId(String id, String userId);

    void deleteByTicketId(String ticketId);
}
