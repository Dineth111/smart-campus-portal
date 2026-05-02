package com.sliitpaf.campuscore.security;

import java.util.List;
import java.util.Set;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.UserRepository;

@Service
public class JwtTokenProvider {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final MongoUserDetailsService userDetailsService;

    public JwtTokenProvider(JwtService jwtService, UserRepository userRepository, MongoUserDetailsService userDetailsService) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.userDetailsService = userDetailsService;
    }

    public String generateToken(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new IllegalArgumentException("Authentication is required to generate JWT");
        }

        Object principal = authentication.getPrincipal();

        String email;
        Set<String> roles;

        switch (principal) {
            case null -> throw new IllegalArgumentException("Principal is null");
            case UserPrincipal userPrincipal -> {
                User user = userPrincipal.getUser();
                email = user.getEmail();
                roles = user.getRoles();
            }
            case OAuth2User oauth2User -> {
                Object emailAttr = oauth2User.getAttributes().get("email");
                email = (emailAttr == null) ? null : String.valueOf(emailAttr);
                if (email == null || email.isBlank()) {
                    throw new IllegalArgumentException("OAuth2 principal does not contain an email attribute");
                }
                User user = userRepository.findByEmail(email)
                        .orElseThrow(() -> new IllegalArgumentException("User not found for email: " + email));
                roles = user.getRoles();
            }
            case String s -> {
                email = s;
                User user = userRepository.findByEmail(email)
                        .orElseThrow(() -> new IllegalArgumentException("User not found for email: " + email));
                roles = user.getRoles();
            }
            default -> throw new IllegalArgumentException("Unsupported principal type: " + principal.getClass());
        }

        List<String> normalizedRoles = (roles == null) ? List.of() : roles.stream()
                .map(Roles::normalize)
                .filter(r -> r != null && !r.isBlank())
                .distinct()
                .toList();

        return jwtService.generateToken(email, normalizedRoles);
    }

    public boolean validateToken(String token) {
        return jwtService.isValid(token);
    }

    public UsernamePasswordAuthenticationToken getAuthentication(String token) {
        if (token == null || token.isBlank() || !validateToken(token)) {
            return null;
        }

        String email = jwtService.extractSubjectEmail(token);
        if (email == null || email.isBlank()) {
            return null;
        }

        UserDetails userDetails = userDetailsService.loadUserByUsername(email);
        return new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
    }
}
