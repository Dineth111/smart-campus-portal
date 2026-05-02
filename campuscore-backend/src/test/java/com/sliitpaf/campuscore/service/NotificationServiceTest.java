package com.sliitpaf.campuscore.service;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.StreamSupport;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import static org.mockito.ArgumentMatchers.any;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;

import com.sliitpaf.campuscore.domain.Notification;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.NotificationRepository;
import com.sliitpaf.campuscore.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private EmailBroadcastService emailBroadcastService;

    @InjectMocks
    private NotificationService notificationService;

    @Test
    void notifyAllUsersResourceCreated_skipsWhenAlreadyBroadcast() {
        Resource resource = new Resource();
        resource.setId("r-1");

        when(notificationRepository.existsByTypeAndResourceId(NotificationService.TYPE_RESOURCE_CREATED, "r-1"))
                .thenReturn(true);

        notificationService.notifyAllUsersResourceCreated(resource);

        verify(userRepository, never()).findAll();
        verify(notificationRepository, never()).saveAll(any());
        verify(emailBroadcastService, never()).emailAllUsersResourceCreated(any());
    }

    @Test
    void notifyAllUsersResourceCreated_savesNotificationsAndSendsEmailOnce() {
        Resource resource = new Resource();
        resource.setId("r-2");
        resource.setName("Projector");
        resource.setType("EQUIPMENT");

        User u1 = new User();
        u1.setId("u-1");
        u1.setEmail("u1@example.com");

        User u2 = new User();
        u2.setId("u-2");
        u2.setEmail("u2@example.com");

        when(notificationRepository.existsByTypeAndResourceId(NotificationService.TYPE_RESOURCE_CREATED, "r-2"))
                .thenReturn(false);
        when(userRepository.findAll()).thenReturn(List.of(u1, u2));

        notificationService.notifyAllUsersResourceCreated(resource);

        ArgumentCaptor<Iterable<Notification>> batchCaptor = ArgumentCaptor.forClass(Iterable.class);
        verify(notificationRepository).saveAll(batchCaptor.capture());

        List<Notification> saved = StreamSupport.stream(batchCaptor.getValue().spliterator(), false)
                .collect(Collectors.toList());
        assertEquals(2, saved.size());
        assertTrue(saved.stream().allMatch(n -> NotificationService.TYPE_RESOURCE_CREATED.equals(n.getType())));
        assertTrue(saved.stream().allMatch(n -> "r-2".equals(n.getResourceId())));

        verify(emailBroadcastService, times(1)).emailAllUsersResourceCreated(resource);
    }
}
