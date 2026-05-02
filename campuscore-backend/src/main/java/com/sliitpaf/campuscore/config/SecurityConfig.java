package com.sliitpaf.campuscore.config;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.util.UriComponentsBuilder;

import com.sliitpaf.campuscore.security.CustomOAuth2UserService;
import com.sliitpaf.campuscore.security.JwtAuthFilter;
import com.sliitpaf.campuscore.security.JwtTokenProvider;

@Configuration
@EnableMethodSecurity
@SuppressWarnings("unused")
public class SecurityConfig {

    /**
     * Stateless JWT API: {@code /api/auth/login} and OAuth2 entry points are public; {@code JwtAuthFilter}
     * validates Bearer tokens on other routes. OAuth success redirects to the SPA with {@code ?token=...}.
     */
    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtAuthFilter jwtAuthFilter,
            CustomOAuth2UserService customOAuth2UserService,
            JwtTokenProvider jwtTokenProvider,
            @Value("${app.frontend.oauth2-redirect-uri:${FRONTEND_OAUTH2_REDIRECT_URI:http://localhost:3000/oauth2/redirect}}") String frontendRedirectUri
    ) throws Exception {
        return http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(auth -> auth
                // Password login + OAuth handshake (browser redirect to Google, callback to /login/oauth2/*)
                .requestMatchers(
                    "/api/auth/login",
                    "/error",
                    "/oauth2/**",
                    "/login/oauth2/**"
                ).permitAll()
                        .requestMatchers("/api/auth/me").authenticated()
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated()
                )
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())
            .oauth2Login(oauth2 -> oauth2
                .userInfoEndpoint(userInfo -> userInfo.userService(customOAuth2UserService))
                .successHandler((request, response, authentication) -> {
                    String jwt = jwtTokenProvider.generateToken(authentication);
                    String targetUrl = UriComponentsBuilder.fromUriString(frontendRedirectUri)
                            .queryParam("token", jwt)
                            .build()
                            .toUriString();
                    response.sendRedirect(targetUrl);
                })
                .failureHandler((request, response, ignored) -> {
                    String signinUrl = signInPageUrl(frontendRedirectUri);
                    String message = "We could not sign you in. Check your email and password. "
                            + "If those are correct, your account must be created by an administrator and assigned "
                            + "one of these roles: Admin, Manager, Lecturer, Technician, or Student. "
                            + "Contact your administrator if you still need access.";
                    String encoded = URLEncoder.encode(message, StandardCharsets.UTF_8);
                    response.sendRedirect(signinUrl + "?loginError=" + encoded);
                })
            )
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of(
            "http://localhost:517*",
            "http://127.0.0.1:517*",
            "http://[::1]:517*",
            "http://localhost:3000"
        ));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    /** Build {@code …/signin} from {@code app.frontend.oauth2-redirect-uri} (e.g. {@code http://host:5173/oauth2/redirect}). */
    static String signInPageUrl(String oauthRedirectUri) {
        URI uri = URI.create(oauthRedirectUri);
        String scheme = uri.getScheme();
        String authority = uri.getRawAuthority();
        if (scheme == null || authority == null) {
            return "http://localhost:5173/signin";
        }
        return scheme + "://" + authority + "/signin";
    }
}

