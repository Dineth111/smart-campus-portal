package com.sliitpaf.campuscore.security;

import java.util.Locale;
import java.util.Objects;
import java.util.Set;

public final class Roles {

    public static final String ADMIN = "ADMIN";
    public static final String MANAGER = "MANAGER";
    public static final String STUDENT = "STUDENT";
    public static final String LECTURE = "LECTURE";
    public static final String TECHNICIAN = "TECHNICIAN";

    /** Roles admins may assign; these are also the only roles that may sign in. */
    public static final Set<String> ALLOWED = Set.of(ADMIN, MANAGER, STUDENT, LECTURE, TECHNICIAN);

    private static final Set<String> LOGIN_ELIGIBLE_NORMALIZED = Set.of(ADMIN, MANAGER, STUDENT, LECTURE, TECHNICIAN);

    private Roles() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if (upper.startsWith("ROLE_")) {
            upper = upper.substring("ROLE_".length());
        }
        if (upper.equals("LECTURER")) {
            return LECTURE;
        }
        if (upper.equals("TECHNICHIAN")) {
            return TECHNICIAN;
        }
        return upper;
    }

    /** True if {@code roles} includes at least one campus role ({@link #ALLOWED}). */
    public static boolean hasLoginEligibleRole(Set<String> roles) {
        if (roles == null || roles.isEmpty()) {
            return false;
        }
        return roles.stream()
                .map(Roles::normalize)
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(r -> !r.isBlank())
                .anyMatch(LOGIN_ELIGIBLE_NORMALIZED::contains);
    }
}
