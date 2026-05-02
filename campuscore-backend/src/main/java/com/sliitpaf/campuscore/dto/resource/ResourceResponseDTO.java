package com.sliitpaf.campuscore.dto.resource;

import com.sliitpaf.campuscore.domain.Resource;

public class ResourceResponseDTO {

    private String id;

    private String name;

    private String type;

    private int capacity;

    private String location;

    private String availabilityWindows;

    private Resource.Status status;

    public ResourceResponseDTO() {
    }

    public ResourceResponseDTO(String id, String name, String type, int capacity, String location,
                               String availabilityWindows, Resource.Status status) {
        this.id = id;
        this.name = name;
        this.type = type;
        this.capacity = capacity;
        this.location = location;
        this.availabilityWindows = availabilityWindows;
        this.status = status;
    }

    // getters & setters
    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public int getCapacity() {
        return capacity;
    }

    public void setCapacity(int capacity) {
        this.capacity = capacity;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public String getAvailabilityWindows() {
        return availabilityWindows;
    }

    public void setAvailabilityWindows(String availabilityWindows) {
        this.availabilityWindows = availabilityWindows;
    }

    public Resource.Status getStatus() {
        return status;
    }

    public void setStatus(Resource.Status status) {
        this.status = status;
    }
}