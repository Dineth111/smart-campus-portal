package com.sliitpaf.campuscore.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.UserRepository;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    @Test
    void registerStudent_savesWithStudentRole() {
        when(userRepository.findByEmail("test@test.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("pass123")).thenReturn("hashed_pass");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0, User.class));

        userService.registerStudent("test@test.com", "pass123", "Test User");

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        User saved = captor.getValue();
        assertEquals("test@test.com", saved.getEmail());
        assertEquals("Test User", saved.getName());
        assertTrue(saved.getRoles().contains("STUDENT"));
        assertEquals("hashed_pass", saved.getPasswordHash());
    }

    @Test
    void registerStudent_throwsWhenEmailAlreadyExists() {
        when(userRepository.findByEmail("exists@test.com")).thenReturn(Optional.of(new User()));

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> userService.registerStudent("exists@test.com", "pass", "Name")
        );
        assertTrue(ex.getMessage().contains("already registered"));
    }

    @Test
    void updateRoles_successfullyUpdatesRoles() {
        User user = new User();
        user.setId("u1");
        when(userRepository.findById("u1")).thenReturn(Optional.of(user));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0, User.class));

        userService.updateRoles("u1", Set.of("LECTURE"));

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertTrue(captor.getValue().getRoles().contains("LECTURE"));
    }

    @Test
    void updateRoles_throwsForInvalidRole() {
        when(userRepository.findById("u1")).thenReturn(Optional.of(new User()));

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> userService.updateRoles("u1", Set.of("INVALID_ROLE"))
        );
        assertTrue(ex.getMessage().contains("Invalid role"));
    }

    @Test
    void createUserByAdmin_throwsWhenAdminRoleRequested() {
        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> userService.createUserByAdmin("a@b.com", "pass", "Name", Set.of("ADMIN"))
        );
        assertTrue(ex.getMessage().contains("Cannot create ADMIN"));
    }
}
