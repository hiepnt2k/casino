package com.casino.api;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ProfileTest extends ApiTest {

    static final String PASSWORD = "/api/account/password";

    static String details(String username, String email) {
        return "{\"username\":\"%s\",\"email\":\"%s\"}".formatted(username, email);
    }

    static String passwords(String current, String next) {
        return "{\"currentPassword\":\"%s\",\"newPassword\":\"%s\"}".formatted(current, next);
    }

    Browser alice() throws Exception {
        var browser = visitor();
        browser.post("/api/auth/register", ALICE);
        return browser;
    }

    @Test
    void changesNameAndEmailAndKeepsTheWallet() throws Exception {
        var browser = alice();
        var answer = browser.post("/api/account", details("Alicia", "alicia@example.com"));
        assertThat(answer.statusCode()).isEqualTo(200);
        assertThat(answer.body()).contains("\"username\":\"Alicia\"", "\"email\":\"alicia@example.com\"");
        assertThat(answer.body()).startsWith("{\"message\":\"Your changes are saved.\",\"data\":{");
        assertThat(browser.get("/api/auth/me").body()).contains("\"username\":\"Alicia\"", "\"email\":\"alicia@example.com\"");
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":20000.00}");

        assertThat(visitor().post("/api/auth/login", login("alicia", "correct horse")).statusCode()).isEqualTo(200);
        assertThat(visitor().post("/api/auth/login", login("alice", "correct horse")).statusCode()).isEqualTo(401);
    }

    @Test
    void ownValuesInAnotherCaseAreFineButTakenOnesAreNot() throws Exception {
        visitor().post("/api/auth/register", account("Bob", "bob@example.com", "correct horse"));
        var browser = alice();
        assertThat(browser.post("/api/account", details("ALICE", "Alice@example.com")).statusCode()).isEqualTo(200);

        var name = browser.post("/api/account", details("bob", "new@example.com"));
        assertThat(name.statusCode()).isEqualTo(409);
        assertThat(name.body()).contains("\"errors\":{\"username\":");
        var email = browser.post("/api/account", details("Alice", "BOB@example.com"));
        assertThat(email.statusCode()).isEqualTo(409);
        assertThat(email.body()).contains("\"errors\":{\"email\":");
        assertThat(browser.get("/api/auth/me").body()).contains("ALICE", "Alice@example.com");
    }

    @Test
    void saysWhatIsWrongWithEachField() throws Exception {
        var browser = alice();
        var bad = browser.post("/api/account", details("a b", "nope"));
        assertThat(bad.statusCode()).isEqualTo(400);
        assertThat(bad.body()).contains("\"username\":\"Use 3", "\"email\":\"This does");
        assertThat(browser.post("/api/account", "{}").body()).contains("\"username\":\"Choose", "\"email\":\"Enter");
        assertThat(browser.post(PASSWORD, passwords("", "short")).body())
                .contains("\"currentPassword\":\"Enter", "\"newPassword\":\"Use at least");
        assertThat(browser.post(PASSWORD, passwords("correct horse", "ế".repeat(40))).body())
                .contains("\"newPassword\":\"This password is too long.");
    }

    @Test
    void aNewPasswordSignsOutEveryoneElse() throws Exception {
        var browser = alice();
        var elsewhere = visitor();
        elsewhere.post("/api/auth/login", login("alice", "correct horse"));
        var bob = visitor();
        bob.post("/api/auth/register", account("Bob", "bob@example.com", "correct horse"));

        var changed = browser.post(PASSWORD, passwords("correct horse", "battery staple"));
        assertThat(changed.statusCode()).isEqualTo(200);
        assertThat(changed.body()).isEqualTo("{\"message\":\"Your password is changed.\",\"data\":null}");

        assertThat(browser.get("/api/auth/me").body()).contains("Alice");
        assertThat(elsewhere.get("/api/auth/me").body()).contains("\"account\":null");
        assertThat(bob.get("/api/auth/me").body()).contains("Bob");
        assertThat(visitor().post("/api/auth/login", login("alice", "correct horse")).statusCode()).isEqualTo(401);
        assertThat(visitor().post("/api/auth/login", login("alice", "battery staple")).statusCode()).isEqualTo(200);
    }

    @Test
    void aWrongCurrentPasswordChangesNothing() throws Exception {
        var browser = alice();
        var refused = browser.post(PASSWORD, passwords("wrong horse", "battery staple"));
        assertThat(refused.statusCode()).isEqualTo(400);
        assertThat(refused.body()).contains("\"errors\":{\"currentPassword\":");
        assertThat(visitor().post("/api/auth/login", login("alice", "correct horse")).statusCode()).isEqualTo(200);
    }

    @Test
    void refusesGuests() throws Exception {
        assertThat(visitor().post("/api/account", details("Alice", "a@example.com")).statusCode()).isIn(401, 403);
        assertThat(visitor().post(PASSWORD, passwords("correct horse", "battery staple")).statusCode()).isIn(401, 403);
    }
}
