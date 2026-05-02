package com.sliitpaf.campuscore.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.security")
public class AppSecurityProperties {

    private final Jwt jwt = new Jwt();
    private final SeedAdmin seedAdmin = new SeedAdmin();

    public Jwt getJwt() {
        return jwt;
    }

    public SeedAdmin getSeedAdmin() {
        return seedAdmin;
    }

    public static class Jwt {
        /**
         * Secret used to sign JWTs (HS256). Must be at least 32 bytes.
         */
        private String secret;

        private long expirationSeconds = 86400;

        public String getSecret() {
            return secret;
        }

        public void setSecret(String secret) {
            this.secret = secret;
        }

        public long getExpirationSeconds() {
            return expirationSeconds;
        }

        public void setExpirationSeconds(long expirationSeconds) {
            this.expirationSeconds = expirationSeconds;
        }
    }

    public static class SeedAdmin {
        private String email;
        private String password;
        private String name;

        public String getEmail() {
            return email;
        }

        public void setEmail(String email) {
            this.email = email;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }
    }
}
