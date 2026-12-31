package com.casino.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

/** Whatever goes wrong, the answer has the same shape. */
@ExtendWith(OutputCaptureExtension.class)
class ErrorTest extends ApiTest {

    static final String LOGIN = "/api/auth/login";

    static void isProblem(HttpResponse<String> answer, int status, String detail) {
        assertThat(answer.statusCode()).as(answer.body()).isEqualTo(status);
        assertThat(answer.headers().firstValue("content-type")).hasValueSatisfying(
                type -> assertThat(type).startsWith("application/problem+json"));
        assertThat(answer.body()).contains("\"status\":" + status, "\"detail\":\"" + detail, "\"errors\":{");
    }

    @Test
    void explainsRequestsThatMakeNoSense() throws Exception {
        var browser = visitor();
        isProblem(browser.post(LOGIN, "{oops"), 400, "The request could not be read.");
        isProblem(browser.post(LOGIN, ""), 400, "The request could not be read.");
        isProblem(browser.post(LOGIN, "{\"login\":{\"a\":1}}"), 400, "The request could not be read.");
        isProblem(browser.post(LOGIN, "{}"), 400, "Please check the form.");
        isProblem(browser.get(LOGIN), 405, "");
        isProblem(browser.get("/api/auth/nope"), 404, "");
        isProblem(browser.get("/api//wallet"), 400, "");
        var text = HttpRequest.newBuilder(URI.create("http://localhost:" + environment.getProperty("local.server.port") + LOGIN))
                .header("Content-Type", "text/plain").header("X-XSRF-TOKEN", browser.cookie("XSRF-TOKEN"))
                .POST(BodyPublishers.ofString("x")).build();
        isProblem(browser.http.send(text, BodyHandlers.ofString()), 415, "");
    }

    @Test
    void explainsWhatSecurityRefuses() throws Exception {
        isProblem(visitor().get("/api/wallet"), 401, "Please sign in.");
        isProblem(new Browser().post(LOGIN, login("alice", "correct horse")), 403, "This request was refused.");
    }

    @Test
    void refusesTextTheDatabaseCannotStore() throws Exception {
        isProblem(visitor().post(LOGIN, login("a\\u0000b", "correct horse")), 400, "Please check the form.");
        isProblem(visitor().post("/api/auth/register", account("Alice", "a\\u0000b@example.com", "correct horse")), 400, "Please");
    }

    @Test
    void aBrokenDatabaseIsNotAWrongPassword(CapturedOutput output) throws Exception {
        var browser = visitor();
        browser.post("/api/auth/register", ALICE);
        jdbc.execute("alter table accounts rename to accounts_away");
        try {
            var answer = visitor().post(LOGIN, login("alice", "correct horse"));
            isProblem(answer, 500, "Something went wrong on our side.");
            assertThat(answer.body()).doesNotContain("accounts", "SQL");
            assertThat(output).contains("Unexpected error, uri=/api/auth/login");
        } finally {
            jdbc.execute("alter table accounts_away rename to accounts");
        }
        isProblem(visitor().post(LOGIN, login("alice", "wrong horse")), 401, "Wrong username, email or password.");
    }

    @Test
    void somethingBrokenBeforeTheControllersLooksTheSame() throws Exception {
        var browser = visitor();
        browser.post("/api/auth/register", ALICE);
        jdbc.execute("alter table spring_session rename to session_away");
        try {
            isProblem(browser.get("/api/auth/me"), 500, "Something went wrong on our side.");
        } finally {
            jdbc.execute("alter table session_away rename to spring_session");
        }
        assertThat(browser.get("/api/auth/me").body()).contains("Alice");
    }

    @Test
    void aDeletedAccountIsSignedOut() throws Exception {
        var browser = visitor();
        browser.post("/api/auth/register", ALICE);
        jdbc.execute("delete from accounts");
        isProblem(browser.get("/api/wallet"), 401, "Please sign in.");
        isProblem(browser.post(WalletTest.CHANGES, WalletTest.change("-5")), 401, "Please sign in.");
        isProblem(browser.post("/api/wallet/refill", ""), 401, "Please sign in.");
        isProblem(browser.post("/api/account", ProfileTest.details("Alice", "a@example.com")), 401, "Please sign in.");
        isProblem(browser.post(ProfileTest.PASSWORD, ProfileTest.passwords("correct horse", "battery staple")), 401, "Please");
        assertThat(browser.get("/api/auth/me").body()).contains("\"account\":null");
    }
}
