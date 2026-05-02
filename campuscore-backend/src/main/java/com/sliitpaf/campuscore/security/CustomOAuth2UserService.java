package com.sliitpaf.campuscore.security;

import java.util.Collection;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.UserRepository;

/**
 * Links Google accounts to {@link User} by email. Only users with an assigned campus role may continue;
 * unknown Google users are not auto-provisioned unless this is the very first user in the database (bootstrap admin).
 */
@Service
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private static final String OAUTH_LOGIN_DENIED = "access_denied";

    private final UserRepository userRepository;

    public CustomOAuth2UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauth2User = fetchOAuth2User(userRequest);

        Map<String, Object> attributes = oauth2User.getAttributes();
        String email = asString(attributes.get("email"));
        String name = firstNonBlank(
                asString(attributes.get("name")),
                asString(attributes.get("given_name")),
                asString(attributes.get("preferred_username")),
                asString(attributes.get("login"))
        );

        if (email == null || email.isBlank()) {
            throw new OAuth2AuthenticationException(
                    new OAuth2Error("invalid_user_info", "Email not found in OAuth2 user attributes", null));
        }
        if (name == null || name.isBlank()) {
            name = email;
        }

        final String resolvedEmail = email;
        final String resolvedName = name;

        Optional<User> existingOpt = userRepository.findByEmail(resolvedEmail);
        User user;

        if (existingOpt.isPresent()) {
            user = existingOpt.get();
        } else if (userRepository.count() == 0) {
            User created = new User();
            created.setEmail(resolvedEmail);
            created.setName(resolvedName);
            created.setRoles(Set.of(Roles.ADMIN));
            user = userRepository.save(created);
        } else {
            throw new OAuth2AuthenticationException(new OAuth2Error(
                    OAUTH_LOGIN_DENIED,
                    "No campus account for this email — an administrator must create and assign your role first.",
                    null));
        }

        if (!Roles.hasLoginEligibleRole(user.getRoles())) {
            throw new OAuth2AuthenticationException(new OAuth2Error(
                    OAUTH_LOGIN_DENIED,
                    "Account does not have an assigned campus role.",
                    null));
        }

        Collection<? extends GrantedAuthority> authorities = toAuthorities(user.getRoles());
        String nameAttributeKey = userRequest.getClientRegistration()
                .getProviderDetails()
                .getUserInfoEndpoint()
                .getUserNameAttributeName();
        if (nameAttributeKey == null || nameAttributeKey.isBlank()) {
            nameAttributeKey = "email";
        }

        return new DefaultOAuth2User(authorities, attributes, nameAttributeKey);
    }

    protected OAuth2User fetchOAuth2User(OAuth2UserRequest userRequest) {
        return super.loadUser(userRequest);
    }

    private static Collection<? extends GrantedAuthority> toAuthorities(Set<String> roles) {
        if (roles == null || roles.isEmpty()) {
            return Set.of();
        }
        return roles.stream()
                .map(Roles::normalize)
                .filter(r -> r != null && !r.isBlank())
                .map(r -> "ROLE_" + r)
                .map(SimpleGrantedAuthority::new)
                .collect(Collectors.toSet());
    }

    private static String asString(Object value) {
        return (value == null) ? null : Objects.toString(value, null);
    }

    private static String firstNonBlank(String... values) {
        if (values == null) {
            return null;
        }
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }
}
