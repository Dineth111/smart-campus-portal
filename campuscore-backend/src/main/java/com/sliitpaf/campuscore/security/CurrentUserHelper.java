package com.sliitpaf.campuscore.security;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.UserRepository;

@Component
public class CurrentUserHelper {

    private final UserRepository userRepository;

    public CurrentUserHelper(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public String getCurrentUserId() {
        String email = getCurrentUserEmail();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new AccessDeniedException("User not found for current principal"));

        if (user.getId() == null || user.getId().isBlank()) {
            throw new AccessDeniedException("Current user id is missing");
        }

        return user.getId();
    }

    private String getCurrentUserEmail() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("No authenticated user in security context");
        }

        Object principal = authentication.getPrincipal();
        String email;

        switch (principal) {
            case null -> throw new AccessDeniedException("Principal is null");
            case UserPrincipal userPrincipal -> email = userPrincipal.getUser().getEmail();
            case UserDetails userDetails -> email = userDetails.getUsername();
            case OAuth2User oauth2User -> {
                Object emailAttr = oauth2User.getAttributes().get("email");
                email = (emailAttr == null) ? null : String.valueOf(emailAttr);
            }
            case String s -> email = s;
            default -> throw new AccessDeniedException("Unsupported principal type: " + principal.getClass());
        }

        if (email == null || email.isBlank()) {
            throw new AccessDeniedException("Current principal email is missing");
        }

        return email;
    }
}
