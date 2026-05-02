package com.sliitpaf.campuscore.controller;

import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.dto.auth.LoginRequest;
import com.sliitpaf.campuscore.dto.auth.LoginResponse;
import com.sliitpaf.campuscore.dto.auth.MeResponse;
import com.sliitpaf.campuscore.repository.UserRepository;
import com.sliitpaf.campuscore.security.JwtService;
import com.sliitpaf.campuscore.security.Roles;
import com.sliitpaf.campuscore.security.UserPrincipal;

import jakarta.validation.Valid;

/**
 * JSON authentication: password login issues a JWT; {@code /me} returns the current user from the token.
 * Google sign-in is handled by Spring OAuth2 ({@code SecurityConfig}) and does not hit this controller.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final UserRepository userRepository;

    public AuthController(AuthenticationManager authenticationManager, JwtService jwtService, UserRepository userRepository) {
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    /** Current user profile derived from JWT subject (email) — used after login or OAuth redirect. */
    @GetMapping("/me")
    public MeResponse me(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated");
        }

        String email = authentication.getName();
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (!Roles.hasLoginEligibleRole(user.getRoles())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        return new MeResponse(user.getId(), user.getEmail(), user.getName(), user.getRoles());
    }

    /**
     * Email/password sign-in: {@link AuthenticationManager} validates credentials, then {@link JwtService}
     * builds a stateless token including role claims for the frontend {@code Authorization} header.
     */
    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword()));

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        User user = principal.getUser();

        if (!Roles.hasLoginEligibleRole(user.getRoles())) {
            throw new BadCredentialsException("Invalid credentials");
        }

        List<String> roles = new ArrayList<>();
        if (user.getRoles() != null) {
            roles.addAll(user.getRoles());
        }

        String token = jwtService.generateToken(user.getEmail(), roles);

        return new LoginResponse(token, user.getId(), user.getEmail(), user.getName(), user.getRoles());
    }

}
