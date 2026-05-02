package com.sliitpaf.campuscore.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockedStatic;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationResults;
import org.springframework.data.mongodb.core.query.Criteria;

import com.sliitpaf.campuscore.controller.ResourceNotFoundException;
import com.sliitpaf.campuscore.domain.Resource;
import com.sliitpaf.campuscore.dto.resource.ResourceRequestDTO;
import com.sliitpaf.campuscore.dto.resource.ResourceResponseDTO;
import com.sliitpaf.campuscore.repository.ResourceRepository;

@ExtendWith(MockitoExtension.class)
class ResourceServiceTest {

    @Mock
    private ResourceRepository resourceRepository;

    @Mock
    private MongoTemplate mongoTemplate;

    @InjectMocks
    private ResourceService resourceService;

    @Test
    void createResource_savesAndReturnsDto() {
        ResourceRequestDTO request = new ResourceRequestDTO(
                "Projector",
                "EQUIPMENT",
                1,
                "Block A",
                "9-5",
                null
        );

        ArgumentCaptor<Resource> entityCaptor = ArgumentCaptor.forClass(Resource.class);

        Resource saved = new Resource();
        saved.setId("r-1");
        saved.setName("Projector");
        saved.setType("EQUIPMENT");
        saved.setCapacity(1);
        saved.setLocation("Block A");
        saved.setAvailabilityWindows("9-5");
        saved.setStatus(Resource.Status.ACTIVE);

        when(resourceRepository.save(any(Resource.class))).thenReturn(saved);

        ResourceResponseDTO response = resourceService.createResource(request);

        verify(resourceRepository).save(entityCaptor.capture());
        Resource toSave = entityCaptor.getValue();
        assertEquals("Projector", toSave.getName());
        assertEquals("EQUIPMENT", toSave.getType());
        assertEquals(1, toSave.getCapacity());
        assertEquals("Block A", toSave.getLocation());
        assertEquals("9-5", toSave.getAvailabilityWindows());
        assertEquals(Resource.Status.ACTIVE, toSave.getStatus());

        assertNotNull(response);
        assertEquals("r-1", response.getId());
        assertEquals("Projector", response.getName());
    }

    @Test
    void updateResource_updatesExistingAndReturnsDto() {
        Resource existing = new Resource();
        existing.setId("r-2");
        existing.setName("Old Name");
        existing.setType("ROOM");
        existing.setCapacity(10);
        existing.setLocation("Old");
        existing.setAvailabilityWindows("old");
        existing.setStatus(Resource.Status.ACTIVE);

        ResourceRequestDTO request = new ResourceRequestDTO(
                "New Name",
                "ROOM",
                30,
                "New Building",
                "9-6",
                Resource.Status.ACTIVE
        );

        when(resourceRepository.findById("r-2")).thenReturn(Optional.of(existing));
        when(resourceRepository.save(any(Resource.class))).thenAnswer(invocation -> invocation.getArgument(0, Resource.class));

        ResourceResponseDTO response = resourceService.updateResource("r-2", request);

        ArgumentCaptor<Resource> saveCaptor = ArgumentCaptor.forClass(Resource.class);
        verify(resourceRepository).save(saveCaptor.capture());

        Resource saved = saveCaptor.getValue();
        assertEquals("r-2", saved.getId());
        assertEquals("New Name", saved.getName());
        assertEquals("ROOM", saved.getType());
        assertEquals(30, saved.getCapacity());
        assertEquals("New Building", saved.getLocation());
        assertEquals("9-6", saved.getAvailabilityWindows());
        assertEquals(Resource.Status.ACTIVE, saved.getStatus());

        assertEquals("r-2", response.getId());
        assertEquals("New Name", response.getName());
    }

    @Test
    void updateResource_throwsWhenNotFound() {
        when(resourceRepository.findById("missing")).thenReturn(Optional.empty());

        ResourceRequestDTO request = new ResourceRequestDTO(
                "Name",
                "ROOM",
                1,
                null,
                null,
                null
        );

        assertThrows(ResourceNotFoundException.class, () -> resourceService.updateResource("missing", request));
        verify(resourceRepository, never()).save(any());
    }

    @Test
    void deleteResource_setsOutOfService() {
        Resource existing = new Resource();
        existing.setId("r-3");
        existing.setStatus(Resource.Status.ACTIVE);

        when(resourceRepository.findById("r-3")).thenReturn(Optional.of(existing));
        when(resourceRepository.save(any(Resource.class))).thenAnswer(invocation -> invocation.getArgument(0, Resource.class));

        resourceService.deleteResource("r-3");

        ArgumentCaptor<Resource> saveCaptor = ArgumentCaptor.forClass(Resource.class);
        verify(resourceRepository).save(saveCaptor.capture());

        assertEquals(Resource.Status.OUT_OF_SERVICE, saveCaptor.getValue().getStatus());
    }

    @Test
    @SuppressWarnings("unchecked")
    void getAllResources_buildsCriteriaFromFilters() {
        Resource r1 = new Resource();
        r1.setId("1");
        r1.setName("Alpha");
        r1.setType("LAB");
        r1.setCapacity(20);
        r1.setLocation("A-Block");
        r1.setStatus(Resource.Status.ACTIVE);

        AggregationResults<Resource> pageResults = (AggregationResults<Resource>) mock(AggregationResults.class);
        when(pageResults.getMappedResults()).thenReturn(List.of(r1));

        AggregationResults<Document> countResults = (AggregationResults<Document>) mock(AggregationResults.class);
        when(countResults.getUniqueMappedResult()).thenReturn(new Document("total", 1L));

        when(mongoTemplate.getCollectionName(Resource.class)).thenReturn("resources");
        when(mongoTemplate.aggregate(any(Aggregation.class), eq("resources"), eq(Resource.class))).thenReturn(pageResults);
        when(mongoTemplate.aggregate(any(Aggregation.class), eq("resources"), eq(Document.class))).thenReturn(countResults);

        try (MockedStatic<Aggregation> aggregationStatic = mockStatic(Aggregation.class, CALLS_REAL_METHODS)) {
            Page<ResourceResponseDTO> page = resourceService.getAllResources(
                    "LAB",
                    10,
                    "A-Block",
                    0,
                    10,
                    Sort.Direction.ASC
            );

            assertEquals(1L, page.getTotalElements());
            assertEquals(1, page.getContent().size());
            assertEquals("Alpha", page.getContent().get(0).getName());

            ArgumentCaptor<Criteria> criteriaCaptor = ArgumentCaptor.forClass(Criteria.class);
            aggregationStatic.verify(() -> Aggregation.match(criteriaCaptor.capture()), times(1));

            Criteria criteria = criteriaCaptor.getAllValues().get(0);
            Document criteriaDoc = criteria.getCriteriaObject();

            assertEquals(Resource.Status.ACTIVE, criteriaDoc.get("status"));

            assertTrue(criteriaDoc.containsKey("type"));
            Object typeObj = criteriaDoc.get("type");
            assertInstanceOf(Pattern.class, typeObj);
            Pattern typePattern = (Pattern) typeObj;
            assertEquals("^\\QLAB\\E$", typePattern.pattern());
            assertTrue((typePattern.flags() & Pattern.CASE_INSENSITIVE) != 0);

            Document capDoc = (Document) criteriaDoc.get("capacity");
            assertEquals(10, capDoc.get("$gte"));

            Object locObj = criteriaDoc.get("location");
            assertInstanceOf(Pattern.class, locObj);
            Pattern locPattern = (Pattern) locObj;
            assertEquals(".*\\QA-Block\\E.*", locPattern.pattern());
            assertTrue((locPattern.flags() & Pattern.CASE_INSENSITIVE) != 0);
        }
    }
}
