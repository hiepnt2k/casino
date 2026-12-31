package com.casino.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.postgresql.PostgreSQLContainer;

/** Talks to the running server over HTTP like a browser does, with a real PostgreSQL. Needs Docker. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class AuthTest {

    @TestConfiguration(proxyBeanMethods = false)
    static class Database {
        @Bean
        @ServiceConnection
        PostgreSQLContainer postgres() {
            return new PostgreSQLContainer("postgres:16-alpine");
        }
    }

    @Autowired
    Environment environment;

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void empty() {
        jdbc.execute("truncate accounts, spring_session cascade");
    }

    /** One visitor with their own cookies. */
    class Browser {
        final CookieManager cookies = new CookieManager();
        final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();

        HttpResponse<String> get(String path) throws Exception {
            return http.send(HttpRequest.newBuilder(uri(path)).build(), BodyHandlers.ofString());
        }

        HttpResponse<String> post(String path, String json) throws Exception {
            var request = HttpRequest.newBuilder(uri(path)).header("Content-Type", "application/json");
            if (cookie("XSRF-TOKEN") != null) {
                request.header("X-XSRF-TOKEN", cookie("XSRF-TOKEN"));
            }
            return http.send(request.POST(BodyPublishers.ofString(json)).build(), BodyHandlers.ofString());
        }

        String cookie(String name) {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(cookie -> cookie.getName().equals(name)).map(HttpCookie::getValue).findFirst().orElse(null);
        }

        private URI uri(String path) {
            return URI.create("http://localhost:" + environment.getProperty("local.server.port") + path);
        }
    }

    Browser visitor() throws Exception {
        var browser = new Browser();
        assertThat(browser.get("/api/auth/me").body()).isEqualTo("{\"account\":null}");
        return browser;
    }

    static String account(String username, String email, String password) {
        return "{\"username\":\"%s\",\"email\":\"%s\",\"password\":\"%s\"}".formatted(username, email, password);
    }

    static String login(String login, String password) {
        return "{\"login\":\"%s\",\"password\":\"%s\"}".formatted(login, password);
    }

    static final String ALICE = account("Alice", "alice@example.com", "correct horse");

    @Test
    void registeringSignsInAndLoggingOutEndsTheSession() throws Exception {
        var browser = visitor();
        var created = browser.post("/api/auth/register", ALICE);
        assertThat(created.statusCode()).isEqualTo(201);
        assertThat(created.body()).contains("\"username\":\"Alice\"").doesNotContain("assword");
        assertThat(created.headers().allValues("set-cookie"))
                .anySatisfy(cookie -> assertThat(cookie).startsWith("CASINO_SESSION=").contains("HttpOnly", "SameSite=Lax"));
        assertThat(browser.get("/api/auth/me").body()).contains("\"username\":\"Alice\"");

        var session = browser.cookie("CASINO_SESSION");
        assertThat(browser.post("/api/auth/logout", "").statusCode()).isEqualTo(204);
        assertThat(browser.get("/api/auth/me").body()).isEqualTo("{\"account\":null}");
        assertThat(session).isNotNull();
        assertThat(jdbc.queryForObject("select count(*) from spring_session where principal_name is not null", Long.class)).isZero();
    }

    @Test
    void signsInWithUsernameOrEmailInAnyCase() throws Exception {
        visitor().post("/api/auth/register", ALICE);
        for (var name : List.of("Alice", "alice", "ALICE@example.com", " alice ")) {
            assertThat(visitor().post("/api/auth/login", login(name, "correct horse")).statusCode()).as(name).isEqualTo(200);
        }
    }

    @Test
    void wrongPasswordAndUnknownAccountLookTheSame() throws Exception {
        visitor().post("/api/auth/register", ALICE);
        var browser = visitor();
        var wrong = browser.post("/api/auth/login", login("alice", "wrong horse"));
        var unknown = browser.post("/api/auth/login", login("nobody", "wrong horse"));
        assertThat(wrong.statusCode()).isEqualTo(401);
        assertThat(unknown.statusCode()).isEqualTo(401);
        assertThat(wrong.body()).isEqualTo(unknown.body());
        assertThat(browser.get("/api/auth/me").body()).isEqualTo("{\"account\":null}");
    }

    @Test
    void refusesTakenNamesAndEmails() throws Exception {
        visitor().post("/api/auth/register", ALICE);
        var name = visitor().post("/api/auth/register", account("aLICE", "other@example.com", "correct horse"));
        assertThat(name.statusCode()).isEqualTo(409);
        assertThat(name.body()).contains("\"errors\":{\"username\":\"This username is taken.\"}");
        var email = visitor().post("/api/auth/register", account("Bob", "Alice@Example.com", "correct horse"));
        assertThat(email.statusCode()).isEqualTo(409);
        assertThat(email.body()).contains("\"errors\":{\"email\":");
    }

    @Test
    void onlyOneOfManyGetsTheSameNameAtOnce() throws Exception {
        var browsers = new Browser[8];
        for (int i = 0; i < browsers.length; i++) {
            browsers[i] = visitor();
        }
        var tries = new java.util.ArrayList<CompletableFuture<Integer>>();
        for (int i = 0; i < browsers.length; i++) {
            var browser = browsers[i];
            var body = account("Alice", "alice" + i + "@example.com", "correct horse");
            tries.add(CompletableFuture.supplyAsync(() -> {
                try {
                    return browser.post("/api/auth/register", body).statusCode();
                } catch (Exception exception) {
                    throw new IllegalStateException(exception);
                }
            }));
        }
        var statuses = tries.stream().map(CompletableFuture::join).toList();
        assertThat(statuses).containsOnly(201, 409).containsOnlyOnce(201);
    }

    @Test
    void saysWhatIsWrongWithEachField() throws Exception {
        var bad = visitor().post("/api/auth/register", account("a b", "nope", "short"));
        assertThat(bad.statusCode()).isEqualTo(400);
        assertThat(bad.body()).contains("\"username\":\"Use 3", "\"email\":\"This does", "\"password\":\"Use at least");
        // 40 characters, but 120 bytes.
        var tooLong = visitor().post("/api/auth/register", account("Alice", "alice@example.com", "ế".repeat(40)));
        assertThat(tooLong.statusCode()).isEqualTo(400);
        assertThat(tooLong.body()).contains("too long");
    }

    @Test
    void storesOnlyAHashOfThePassword() throws Exception {
        visitor().post("/api/auth/register", ALICE);
        assertThat(jdbc.queryForObject("select password_hash from accounts", String.class)).startsWith("{bcrypt}");
    }

    @Test
    void refusesPostsWithoutTheCsrfTokenAndGuestsElsewhere() throws Exception {
        assertThat(new Browser().post("/api/auth/register", ALICE).statusCode()).isIn(401, 403);
        assertThat(jdbc.queryForObject("select count(*) from accounts", Long.class)).isZero();
        assertThat(visitor().get("/api/anything-else").statusCode()).isEqualTo(401);
    }
}
