package com.sliitpaf.campuscore.dto.user;

import java.util.Set;

import jakarta.validation.constraints.NotEmpty;

public class UpdateRolesRequest {

    @NotEmpty
    private Set<String> roles;

    public UpdateRolesRequest() {
    }

    public UpdateRolesRequest(Set<String> roles) {
        this.roles = roles;
    }

    public Set<String> getRoles() {
        return roles;
    }

    public void setRoles(Set<String> roles) {
        this.roles = roles;
    }
}
