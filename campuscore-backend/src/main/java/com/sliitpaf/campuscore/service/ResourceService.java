package com.sliitpaf.campuscore.service;

import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;
import org.springframework.data.mongodb.core.aggregation.MatchOperation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Service;

import com.sliitpaf.campuscore.controller.ResourceNotFoundException;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.dto.resource.ResourceRequestDTO;
import com.sliitpaf.campuscore.dto.resource.ResourceResponseDTO;
import com.sliitpaf.campuscore.mapper.ResourceMapper;
import com.sliitpaf.campuscore.repository.ResourceRepository;

@Service
public class ResourceService {

    private static final Logger log = LoggerFactory.getLogger(ResourceService.class);

    private final ResourceRepository resourceRepository;
    private final MongoTemplate mongoTemplate;
    private final NotificationService notificationService;

    public ResourceService(ResourceRepository resourceRepository, MongoTemplate mongoTemplate, NotificationService notificationService) {
        this.resourceRepository = resourceRepository;
        this.mongoTemplate = mongoTemplate;
        this.notificationService = notificationService;
    }

    public ResourceResponseDTO createResource(ResourceRequestDTO dto) {
        Resource resource = ResourceMapper.toEntity(dto);
        Resource saved = resourceRepository.save(resource);

        if (notificationService != null) {
            try {
                notificationService.notifyAllUsersResourceCreated(saved);
            } catch (RuntimeException ex) {
                // Don't fail the create-resource request if notifications can't be created.
                log.warn("Failed to create notifications for new resource id={}", saved.getId(), ex);
            }
        }

        return ResourceMapper.toResponseDTO(saved);
    }

    public ResourceResponseDTO updateResource(String id, ResourceRequestDTO dto) {
        Resource resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found: " + id));

        ResourceMapper.updateEntity(resource, dto);
        Resource saved = resourceRepository.save(resource);
        return ResourceMapper.toResponseDTO(saved);
    }

    public void deleteResource(String id) {
        Resource resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found: " + id));

        resource.setStatus(Resource.Status.OUT_OF_SERVICE);
        resourceRepository.save(resource);
    }

    public ResourceResponseDTO getResourceById(String id) {
        Resource resource = resourceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found: " + id));

        return ResourceMapper.toResponseDTO(resource);
    }

    public Page<ResourceResponseDTO> getAllResources(
            String type,
            Integer minCapacity,
            String location,
            int page,
            int size,
            Sort.Direction sortDirection) {

        MatchOperation match = buildMatchOperation(type, minCapacity, location);
        Sort sort = Sort.by(sortDirection, "name");
        long skip = (long) page * size;

        String collectionName = mongoTemplate.getCollectionName(Resource.class);

        Aggregation aggregation = Aggregation.newAggregation(
                match,
                Aggregation.sort(sort),
                Aggregation.skip(skip),
                Aggregation.limit(size)
        );

        AggregationResults<Resource> results = mongoTemplate.aggregate(aggregation, collectionName, Resource.class);
        List<ResourceResponseDTO> items = results.getMappedResults().stream()
                .map(ResourceMapper::toResponseDTO)
                .collect(Collectors.toList());

        Aggregation countAggregation = Aggregation.newAggregation(
                match,
                Aggregation.count().as("total")
        );

        AggregationResults<Document> countResults = mongoTemplate.aggregate(countAggregation, collectionName, Document.class);
        long total = 0L;
        Document countDoc = countResults.getUniqueMappedResult();
        if (countDoc != null) {
            Number totalNumber = countDoc.get("total", Number.class);
            total = totalNumber == null ? 0L : totalNumber.longValue();
        }

        PageRequest pageable = PageRequest.of(page, size, sort);
        return new PageImpl<>(items, pageable, total);
    }

    private MatchOperation buildMatchOperation(String type, Integer minCapacity, String location) {
        Criteria criteria = Criteria.where("status").is(Resource.Status.ACTIVE);

        if (type != null && !type.isBlank()) {
            String typeRegex = "^" + Pattern.quote(type.trim()) + "$";
            criteria = criteria.and("type").regex(typeRegex, "i");
        }

        if (minCapacity != null) {
            criteria = criteria.and("capacity").gte(minCapacity);
        }

        if (location != null && !location.isBlank()) {
            String locationRegex = ".*" + Pattern.quote(location.trim()) + ".*";
            criteria = criteria.and("location").regex(locationRegex, "i");
        }

        return Aggregation.match(criteria);
    }
}