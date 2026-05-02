package com.sliitpaf.campuscore.repository;

import static org.junit.jupiter.api.Assertions.*;

import java.io.IOException;
import java.net.ServerSocket;
import java.util.List;
import java.util.Set;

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

import com.sliitpaf.campuscore.domain.User;

@DataMongoTest
class UserRepositoryIT {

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
    private UserRepository userRepository;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
    }

    private User buildUser(String email, String name, Set<String> roles) {
        User u = new User();
        u.setEmail(email);
        u.setName(name);
        u.setRoles(roles);
        return u;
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
    void saveAndFindByEmail() {
        userRepository.save(buildUser("john@test.com", "John", Set.of("STUDENT")));

        assertTrue(userRepository.findByEmail("john@test.com").isPresent());
        assertEquals("John", userRepository.findByEmail("john@test.com").orElseThrow().getName());
        assertTrue(userRepository.findByEmail("nobody@test.com").isEmpty());
    }

    @Test
    void findByRolesContaining_returnsMatchingUsers() {
        userRepository.save(buildUser("admin@test.com", "A", Set.of("ADMIN")));
        userRepository.save(buildUser("student@test.com", "S", Set.of("STUDENT")));

        List<User> admins = userRepository.findByRolesContaining("ADMIN");
        assertEquals(1, admins.size());
        assertEquals("admin@test.com", admins.get(0).getEmail());
    }

    @Test
    void findByRolesContaining_returnsEmptyWhenNoMatch() {
        userRepository.save(buildUser("only@test.com", "O", Set.of("STUDENT")));

        List<User> techs = userRepository.findByRolesContaining("TECHNICIAN");
        assertEquals(0, techs.size());
    }

    @Test
    void findAll_returnsAllSavedUsers() {
        userRepository.save(buildUser("a@test.com", "A", Set.of("STUDENT")));
        userRepository.save(buildUser("b@test.com", "B", Set.of("STUDENT")));
        userRepository.save(buildUser("c@test.com", "C", Set.of("STUDENT")));

        assertEquals(3, userRepository.findAll().size());
    }

    @Test
    void deleteUser_removesFromRepository() {
        User saved = userRepository.save(buildUser("one@test.com", "One", Set.of("STUDENT")));

        userRepository.deleteById(saved.getId());

        assertTrue(userRepository.findById(saved.getId()).isEmpty());
    }
}
