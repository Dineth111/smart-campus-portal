package com.sliitpaf.campuscore.controller;

import java.net.URI;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.sliitpaf.campuscore.dto.resource.ResourceRequestDTO;
import com.sliitpaf.campuscore.dto.resource.ResourceResponseDTO;
import com.sliitpaf.campuscore.service.ResourceService;

@RestController
@CrossOrigin(originPatterns = {"http://localhost:517*", "http://localhost:3000"})
public class ResourceController {

    private final ResourceService resourceService;

    public ResourceController(ResourceService resourceService) {
        this.resourceService = resourceService;
    }

    @GetMapping("/api/resources")
    public ResponseEntity<Page<ResourceResponseDTO>> getAllResources(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) Integer minCapacity,
            @RequestParam(required = false) String location,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "asc") String sort) {

        Sort.Direction direction;
        try {
            direction = Sort.Direction.fromString(sort);
        } catch (IllegalArgumentException ex) {
            direction = Sort.Direction.ASC;
        }

        Page<ResourceResponseDTO> resources = resourceService.getAllResources(type, minCapacity, location, page, size, direction);
        return ResponseEntity.ok(resources);
    }

    @GetMapping("/api/resources/{id}")
    public ResponseEntity<ResourceResponseDTO> getResourceById(@PathVariable String id) {
        ResourceResponseDTO resource = resourceService.getResourceById(id);
        return ResponseEntity.ok(resource);
    }

    @PostMapping("/api/admin/resources")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ResourceResponseDTO> createResource(@Valid @RequestBody ResourceRequestDTO dto) {
        ResourceResponseDTO created = resourceService.createResource(dto);
        URI location = URI.create("/api/resources/" + created.getId());
        return ResponseEntity.created(location).body(created);
    }

    @PutMapping("/api/admin/resources/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ResourceResponseDTO> updateResource(
            @PathVariable String id,
            @Valid @RequestBody ResourceRequestDTO dto) {

        ResourceResponseDTO updated = resourceService.updateResource(id, dto);
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/api/admin/resources/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteResource(@PathVariable String id) {
        resourceService.deleteResource(id);
        return ResponseEntity.noContent().build();
    }
}