package com.sliitpaf.campuscore.controller;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.dto.user.CreateUserRequest;
import com.sliitpaf.campuscore.dto.user.UpdateRolesRequest;
import com.sliitpaf.campuscore.dto.user.UpdateUserRequest;
import com.sliitpaf.campuscore.security.CurrentUserHelper;
import com.sliitpaf.campuscore.service.UserService;

import jakarta.validation.Valid;

/**
 * Admin-only user management ({@code hasRole("ADMIN")} in {@code SecurityConfig}).
 * {@link #createUser(CreateUserRequest)} backs the frontend “Add users” modal ({@code POST} with one role set).
 */
@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

    private final UserService userService;
    private final CurrentUserHelper currentUserHelper;

    public AdminUserController(UserService userService, CurrentUserHelper currentUserHelper) {
        this.userService = userService;
        this.currentUserHelper = currentUserHelper;
    }

    /** Creates a student/staff account (not ADMIN); duplicates email → {@link BadRequestException}. */
    @PostMapping
    public User createUser(@Valid @RequestBody CreateUserRequest request) {
        try {
            return userService.createUserByAdmin(request.getEmail(), request.getPassword(), request.getName(), request.getRoles());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException(ex.getMessage(), ex);
        }
    }

    @PutMapping("/{userId}/roles")
    public User updateRoles(@PathVariable String userId, @Valid @RequestBody UpdateRolesRequest request) {
        try {
            return userService.updateRoles(userId, request.getRoles());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException(ex.getMessage(), ex);
        }
    }

    @PutMapping("/{userId}")
    public User updateUser(@PathVariable String userId, @Valid @RequestBody UpdateUserRequest request) {
        String password = (request.getPassword() == null || request.getPassword().isBlank()) ? null : request.getPassword();
        try {
            return userService.updateUserByAdmin(userId, request.getName(), request.getEmail(), request.getRoles(), password);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException(ex.getMessage(), ex);
        }
    }

    @DeleteMapping("/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteUser(@PathVariable String userId) {
        try {
            userService.deleteUserByAdmin(userId, currentUserHelper.getCurrentUserId());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException(ex.getMessage(), ex);
        }
    }
}
