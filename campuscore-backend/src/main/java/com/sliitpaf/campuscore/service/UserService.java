package com.sliitpaf.campuscore.service;

import java.util.HashSet;
import java.util.Set;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.UserRepository;
import com.sliitpaf.campuscore.security.Roles;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public User registerStudent(String email, String rawPassword, String displayName) {
        return createUserByAdmin(email, rawPassword, displayName, Set.of(Roles.STUDENT));
    }

    public User seedAdminIfMissing(String email, String rawPassword, String displayName) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            User admin = new User();
            admin.setEmail(email);
            admin.setName(displayName);
            admin.setRoles(Set.of(Roles.ADMIN));
            admin.setPasswordHash(passwordEncoder.encode(rawPassword));
            return userRepository.save(admin);
        });
    }

    public User updateRoles(String userId, Set<String> requestedRoles) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));

        Set<String> normalized = new HashSet<>();
        for (String role : requestedRoles) {
            String r = Roles.normalize(role);
            if (r == null || r.isBlank() || !Roles.ALLOWED.contains(r)) {
                throw new IllegalArgumentException("Invalid role: " + role);
            }
            normalized.add(r);
        }

        user.setRoles(normalized);
        return userRepository.save(user);
    }

    /**
     * Persists a new campus user with bcrypt password and normalized roles ({@link Roles#normalize}).
     * Used by {@code AdminUserController#createUser}; rejects ADMIN role and duplicate emails.
     */
    public User createUserByAdmin(String email, String rawPassword, String displayName, Set<String> requestedRoles) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        if (rawPassword == null || rawPassword.isBlank()) {
            throw new IllegalArgumentException("Password is required");
        }
        if (displayName == null || displayName.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
        if (requestedRoles == null || requestedRoles.isEmpty()) {
            throw new IllegalArgumentException("At least one role is required");
        }

        if (userRepository.findByEmail(email).isPresent()) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }

        Set<String> normalized = new HashSet<>();
        for (String role : requestedRoles) {
            String r = Roles.normalize(role);
            if (r == null || r.isBlank() || !Roles.ALLOWED.contains(r)) {
                throw new IllegalArgumentException("Invalid role: " + role);
            }
            normalized.add(r);
        }

        if (normalized.contains(Roles.ADMIN)) {
            throw new IllegalArgumentException("Cannot create ADMIN users via this API");
        }

        User user = new User();
        user.setEmail(email);
        user.setName(displayName);
        user.setRoles(normalized);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        return userRepository.save(user);
    }

    public User updateUserByAdmin(String userId, String name, String email, Set<String> requestedRoles, String newPasswordOrNull) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Name is required");
        }
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        if (requestedRoles == null || requestedRoles.isEmpty()) {
            throw new IllegalArgumentException("At least one role is required");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));

        if (!email.equals(user.getEmail())) {
            userRepository.findByEmail(email)
                    .filter(u -> !u.getId().equals(userId))
                    .ifPresent(u -> {
                        throw new IllegalArgumentException("Email already registered: " + email);
                    });
        }

        Set<String> normalized = new HashSet<>();
        for (String role : requestedRoles) {
            String r = Roles.normalize(role);
            if (r == null || r.isBlank() || !Roles.ALLOWED.contains(r)) {
                throw new IllegalArgumentException("Invalid role: " + role);
            }
            normalized.add(r);
        }

        boolean wasAdmin = user.getRoles() != null && user.getRoles().stream()
                .anyMatch(ru -> Roles.ADMIN.equals(Roles.normalize(ru)));
        boolean willBeAdmin = normalized.contains(Roles.ADMIN);
        if (wasAdmin && !willBeAdmin) {
            int adminCount = userRepository.findByRolesContaining(Roles.ADMIN).size();
            if (adminCount <= 1) {
                throw new IllegalArgumentException("Cannot remove the only administrator");
            }
        }

        user.setName(name.trim());
        user.setEmail(email.trim());
        user.setRoles(normalized);

        if (newPasswordOrNull != null && !newPasswordOrNull.isBlank()) {
            user.setPasswordHash(passwordEncoder.encode(newPasswordOrNull));
        }

        return userRepository.save(user);
    }

    public void deleteUserByAdmin(String userId, String currentUserId) {
        if (userId == null || userId.isBlank()) {
            throw new IllegalArgumentException("User id is required");
        }
        if (userId.equals(currentUserId)) {
            throw new IllegalArgumentException("You cannot delete your own account");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));

        boolean isAdmin = user.getRoles() != null && user.getRoles().stream()
                .anyMatch(ru -> Roles.ADMIN.equals(Roles.normalize(ru)));
        if (isAdmin) {
            int adminCount = userRepository.findByRolesContaining(Roles.ADMIN).size();
            if (adminCount <= 1) {
                throw new IllegalArgumentException("Cannot delete the only administrator");
            }
        }

        userRepository.deleteById(userId);
    }
}
