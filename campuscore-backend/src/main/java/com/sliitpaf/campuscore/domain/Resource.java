package com.sliitpaf.campuscore.domain;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Document(collection = "resources")
@Getter
@Setter
@NoArgsConstructor
public class Resource {

    @Id
    private String id; // ✅ Mongo uses String (ObjectId)

    @NotBlank
    private String name;

    @NotBlank
    private String type;

    private int capacity;

    private String location;

    private String availabilityWindows;

    private Status status = Status.ACTIVE;

    public enum Status {
        ACTIVE,
        OUT_OF_SERVICE
    }
}