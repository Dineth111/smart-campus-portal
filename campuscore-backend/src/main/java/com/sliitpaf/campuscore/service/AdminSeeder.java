package com.sliitpaf.campuscore.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
public class AdminSeeder implements ApplicationRunner {

    private final UserService userService;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminName;

    public AdminSeeder(
            UserService userService,
            @Value("${app.security.seed-admin.email:${ADMIN_EMAIL:admin@campuscore.local}}") String adminEmail,
            @Value("${app.security.seed-admin.password:${ADMIN_PASSWORD:admin123}}") String adminPassword,
            @Value("${app.security.seed-admin.name:${ADMIN_NAME:Admin}}") String adminName) {
        this.userService = userService;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.adminName = adminName;
    }

    @Override
    public void run(ApplicationArguments args) {
        userService.seedAdminIfMissing(adminEmail, adminPassword, adminName);
    }
}
