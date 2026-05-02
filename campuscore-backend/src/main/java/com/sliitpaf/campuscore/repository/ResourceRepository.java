package com.sliitpaf.campuscore.repository;

import java.util.List;

import org.springframework.data.mongodb.repository.MongoRepository;
import com.sliitpaf.campuscore.domain.Resource;

public interface ResourceRepository extends MongoRepository<Resource, String> {

    List<Resource> findByType(String type);

    List<Resource> findByStatus(Resource.Status status);

    List<Resource> findByCapacityGreaterThanEqual(int capacity);

    List<Resource> findByLocationContainingIgnoreCase(String location);

    boolean existsByName(String name);
}