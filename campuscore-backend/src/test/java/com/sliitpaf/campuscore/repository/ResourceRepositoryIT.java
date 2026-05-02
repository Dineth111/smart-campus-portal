package com.sliitpaf.campuscore.repository;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.net.ServerSocket;
import java.util.List;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.mongodb.test.autoconfigure.DataMongoTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import de.flapdoodle.embed.mongo.config.Net;
import de.flapdoodle.embed.mongo.distribution.Version;
import de.flapdoodle.embed.mongo.transitions.Mongod;
import de.flapdoodle.embed.mongo.transitions.RunningMongodProcess;
import de.flapdoodle.reverse.TransitionWalker;
import de.flapdoodle.reverse.transitions.Start;

import com.sliitpaf.campuscore.domain.Resource;

@DataMongoTest
class ResourceRepositoryIT {

    private static final EmbeddedMongo EMBEDDED_MONGO = EmbeddedMongo.start();

    @DynamicPropertySource
    static void mongoProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.mongodb.uri", EMBEDDED_MONGO::getUri);
        registry.add("spring.data.mongodb.uri", EMBEDDED_MONGO::getUri);
        registry.add("spring.data.mongodb.database", () -> "campuscore-test");
    }

    @AfterAll
    static void tearDownAll() {
        EMBEDDED_MONGO.stop();
    }

    @Autowired
    private ResourceRepository resourceRepository;

    @BeforeEach
    void setUp() {
        resourceRepository.deleteAll();
    }

    private static final class EmbeddedMongo {
        private final TransitionWalker.ReachedState<RunningMongodProcess> reachedState;
        private final int port;

        private EmbeddedMongo(TransitionWalker.ReachedState<RunningMongodProcess> reachedState, int port) {
            this.reachedState = reachedState;
            this.port = port;
        }

        static EmbeddedMongo start() {
            try {
                int port = findFreePort();
                Net net = Net.defaults().withPort(port);
                Mongod mongod = Mongod.builder()
                        .net(Start.to(Net.class).initializedWith(net))
                        .build();

                TransitionWalker.ReachedState<RunningMongodProcess> reachedState = mongod.start(Version.V6_0_15);
                int actualPort = reachedState.current().getServerAddress().getPort();
                return new EmbeddedMongo(reachedState, actualPort);
            } catch (Exception ex) {
                throw new IllegalStateException("Failed to start embedded MongoDB", ex);
            }
        }

        String getUri() {
            return "mongodb://localhost:" + this.port + "/campuscore-test";
        }

        void stop() {
            if (this.reachedState != null) {
                this.reachedState.close();
            }
        }

        private static int findFreePort() {
            try (ServerSocket socket = new ServerSocket(0)) {
                socket.setReuseAddress(true);
                return socket.getLocalPort();
            } catch (IOException ex) {
                throw new IllegalStateException("Failed to find a free TCP port", ex);
            }
        }
    }

    @Test
    void saveAndFindById() {
        Resource resource = new Resource();
        resource.setName("Projector A");
        resource.setType("EQUIPMENT");
        resource.setCapacity(1);
        resource.setLocation("Block A");
        resource.setAvailabilityWindows("9-5");
        resource.setStatus(Resource.Status.ACTIVE);

        Resource saved = resourceRepository.save(resource);

        assertNotNull(saved.getId());

        Resource found = resourceRepository.findById(saved.getId()).orElseThrow();
        assertEquals("Projector A", found.getName());
        assertEquals("EQUIPMENT", found.getType());
    }

    @Test
    void findByType() {
        Resource r1 = new Resource();
        r1.setName("Lab 1");
        r1.setType("LAB");
        r1.setCapacity(25);
        r1.setLocation("Block A");
        r1.setStatus(Resource.Status.ACTIVE);

        Resource r2 = new Resource();
        r2.setName("Room 101");
        r2.setType("ROOM");
        r2.setCapacity(40);
        r2.setLocation("Block B");
        r2.setStatus(Resource.Status.ACTIVE);

        resourceRepository.saveAll(List.of(r1, r2));

        List<Resource> labs = resourceRepository.findByType("LAB");
        assertEquals(1, labs.size());
        assertEquals("Lab 1", labs.get(0).getName());
    }

    @Test
    void findByCapacityGreaterThanEqual() {
        Resource small = new Resource();
        small.setName("Small Room");
        small.setType("ROOM");
        small.setCapacity(10);
        small.setLocation("Block A");
        small.setStatus(Resource.Status.ACTIVE);

        Resource big = new Resource();
        big.setName("Big Hall");
        big.setType("HALL");
        big.setCapacity(100);
        big.setLocation("Block C");
        big.setStatus(Resource.Status.ACTIVE);

        resourceRepository.saveAll(List.of(small, big));

        List<Resource> results = resourceRepository.findByCapacityGreaterThanEqual(50);
        assertEquals(1, results.size());
        assertEquals("Big Hall", results.get(0).getName());
    }

    @Test
    void findByLocationContainingIgnoreCase() {
        Resource r1 = new Resource();
        r1.setName("Device Store");
        r1.setType("EQUIPMENT");
        r1.setCapacity(1);
        r1.setLocation("Main Building - Floor 1");
        r1.setStatus(Resource.Status.ACTIVE);

        Resource r2 = new Resource();
        r2.setName("Lecture Hall");
        r2.setType("HALL");
        r2.setCapacity(200);
        r2.setLocation("Annex");
        r2.setStatus(Resource.Status.ACTIVE);

        resourceRepository.saveAll(List.of(r1, r2));

        List<Resource> results = resourceRepository.findByLocationContainingIgnoreCase("main building");
        assertEquals(1, results.size());
        assertEquals("Device Store", results.get(0).getName());
    }

    @Test
    void existsByName() {
        Resource resource = new Resource();
        resource.setName("Unique Resource");
        resource.setType("ROOM");
        resource.setCapacity(10);
        resource.setLocation("Block Z");
        resource.setStatus(Resource.Status.ACTIVE);

        resourceRepository.save(resource);

        assertTrue(resourceRepository.existsByName("Unique Resource"));
        assertFalse(resourceRepository.existsByName("Does Not Exist"));
    }
}
