package com.sliitpaf.campuscore.mapper;

import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.dto.resource.ResourceRequestDTO;
import com.sliitpaf.campuscore.dto.resource.ResourceResponseDTO;

public final class ResourceMapper {

    private ResourceMapper() {
    }

    public static Resource toEntity(ResourceRequestDTO dto) {
        if (dto == null) {
            return null;
        }

        Resource resource = new Resource();
        resource.setName(dto.getName());
        resource.setType(dto.getType());
        resource.setCapacity(dto.getCapacity());
        resource.setLocation(dto.getLocation());
        resource.setAvailabilityWindows(dto.getAvailabilityWindows());
        if (dto.getStatus() != null) {
            resource.setStatus(dto.getStatus());
        }
        return resource;
    }

    public static void updateEntity(Resource resource, ResourceRequestDTO dto) {
        if (resource == null || dto == null) {
            return;
        }

        resource.setName(dto.getName());
        resource.setType(dto.getType());
        resource.setCapacity(dto.getCapacity());
        resource.setLocation(dto.getLocation());
        resource.setAvailabilityWindows(dto.getAvailabilityWindows());
        if (dto.getStatus() != null) {
            resource.setStatus(dto.getStatus());
        }
    }

    public static ResourceResponseDTO toResponseDTO(Resource resource) {
        if (resource == null) {
            return null;
        }

        return new ResourceResponseDTO(
                resource.getId(),
                resource.getName(),
                resource.getType(),
                resource.getCapacity(),
                resource.getLocation(),
                resource.getAvailabilityWindows(),
                resource.getStatus());
    }
}
