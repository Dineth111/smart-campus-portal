package com.sliitpaf.campuscore.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;

import com.sliitpaf.campuscore.domain.User;
import com.sliitpaf.campuscore.repository.UserRepository;

class CustomOAuth2UserServiceTest {

    @Test
    void loadUser_createsAdminWhenFirstUser() {
        UserRepository userRepository = Mockito.mock(UserRepository.class);
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.empty());
        when(userRepository.count()).thenReturn(0L);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0, User.class));

        CustomOAuth2UserService service = new TestableCustomOAuth2UserService(userRepository, oauth2User(
                Map.of("email", "alice@example.com", "name", "Alice")
        ));

        OAuth2UserRequest request = oauth2UserRequest();
        OAuth2User result = service.loadUser(request);

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertThat(saved.getValue().getEmail()).isEqualTo("alice@example.com");
        assertThat(saved.getValue().getName()).isEqualTo("Alice");
        assertThat(saved.getValue().getRoles()).containsExactly(Roles.ADMIN);

        assertThat(result.getAuthorities())
            .extracting(GrantedAuthority::getAuthority)
            .contains("ROLE_ADMIN");
    }

    @Test
    void loadUser_rejectsNewGoogleUserWhenDatabaseNotEmpty() {
        UserRepository userRepository = Mockito.mock(UserRepository.class);
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.empty());
        when(userRepository.count()).thenReturn(5L);

        CustomOAuth2UserService service = new TestableCustomOAuth2UserService(userRepository, oauth2User(
                Map.of("email", "bob@example.com", "name", "Bob")
        ));

        assertThrows(OAuth2AuthenticationException.class, () -> service.loadUser(oauth2UserRequest()));

        Mockito.verify(userRepository, Mockito.never()).save(any(User.class));
    }

    @Test
    void loadUser_rejectsExistingUserWithoutEligibleRole() {
        UserRepository userRepository = Mockito.mock(UserRepository.class);
        User existing = new User();
        existing.setEmail("no-role@example.com");
        existing.setName("Nobody");
        existing.setRoles(Set.of("ROLE_USER"));

        when(userRepository.findByEmail("no-role@example.com")).thenReturn(Optional.of(existing));

        CustomOAuth2UserService service = new TestableCustomOAuth2UserService(userRepository, oauth2User(
                Map.of("email", "no-role@example.com", "name", "Nobody")
        ));

        assertThrows(OAuth2AuthenticationException.class, () -> service.loadUser(oauth2UserRequest()));
        Mockito.verify(userRepository, Mockito.never()).save(any(User.class));
    }

    @Test
    void loadUser_usesExistingUserRoles() {
        UserRepository userRepository = Mockito.mock(UserRepository.class);

        User existing = new User();
        existing.setEmail("carol@example.com");
        existing.setName("Carol");
        existing.setRoles(Set.of(Roles.ADMIN));

        when(userRepository.findByEmail("carol@example.com")).thenReturn(Optional.of(existing));

        CustomOAuth2UserService service = new TestableCustomOAuth2UserService(userRepository, oauth2User(
                Map.of("email", "carol@example.com", "name", "Carol")
        ));

        OAuth2User result = service.loadUser(oauth2UserRequest());

        assertThat(result.getAuthorities())
            .extracting(GrantedAuthority::getAuthority)
            .contains("ROLE_ADMIN");
        Mockito.verify(userRepository, Mockito.never()).save(any(User.class));
    }

    private static OAuth2User oauth2User(Map<String, Object> attributes) {
        OAuth2User oauth2User = Mockito.mock(OAuth2User.class);
        when(oauth2User.getAttributes()).thenReturn(attributes);
        return oauth2User;
    }

    private static OAuth2UserRequest oauth2UserRequest() {
        ClientRegistration registration = ClientRegistration.withRegistrationId("google")
                .clientId("test-client")
                .clientSecret("test-secret")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("{baseUrl}/login/oauth2/code/{registrationId}")
                .scope("email", "profile")
                .authorizationUri("https://example.com/oauth2/auth")
                .tokenUri("https://example.com/oauth2/token")
                .userInfoUri("https://example.com/oauth2/userinfo")
                .userNameAttributeName("email")
                .clientName("Google")
                .build();

        OAuth2AccessToken token = new OAuth2AccessToken(
                OAuth2AccessToken.TokenType.BEARER,
                "access-token",
                Instant.now(),
                Instant.now().plusSeconds(60)
        );

        return new OAuth2UserRequest(registration, token);
    }

    private static final class TestableCustomOAuth2UserService extends CustomOAuth2UserService {

        private final OAuth2User oauth2User;

        private TestableCustomOAuth2UserService(UserRepository userRepository, OAuth2User oauth2User) {
            super(userRepository);
            this.oauth2User = oauth2User;
        }

        @Override
        protected OAuth2User fetchOAuth2User(OAuth2UserRequest userRequest) {
            return oauth2User;
        }
    }
}
