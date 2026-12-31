package com.casino.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;

class WalletTest extends ApiTest {

    Browser player(String name) throws Exception {
        var browser = visitor();
        assertThat(browser.post("/api/auth/register", account(name, name + "@example.com", "correct horse")).statusCode())
                .isEqualTo(201);
        return browser;
    }

    static String change(UUID id, String amount) {
        return "{\"id\":\"%s\",\"amount\":%s}".formatted(id, amount);
    }

    static String change(String amount) {
        return change(UUID.randomUUID(), amount);
    }

    static final String CHANGES = "/api/wallet/changes";

    /** The balance must always be the sum of everything that happened. */
    void ledgerAddsUp() {
        assertThat(jdbc.queryForObject("""
                select count(*) from wallet w
                where balance <> (select sum(amount) from wallet_change c where c.account_id = w.account_id)
                """, Long.class)).isZero();
    }

    @Test
    void startsWithTwentyThousandAndKeepsChangesAcrossLogins() throws Exception {
        var browser = player("alice");
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":20000.00}");
        assertThat(browser.post(CHANGES, change("-25")).body()).contains("\"balance\":19975.00}");
        assertThat(browser.post(CHANGES, change("37.5")).body()).contains("\"balance\":20012.50}");

        var elsewhere = visitor();
        elsewhere.post("/api/auth/login", login("alice", "correct horse"));
        assertThat(elsewhere.get("/api/wallet").body()).contains("\"balance\":20012.50}");
        ledgerAddsUp();
    }

    @Test
    void aChangeSentTwiceCountsOnce() throws Exception {
        var browser = player("alice");
        var change = change("-100");
        assertThat(browser.post(CHANGES, change).body()).contains("\"balance\":19900.00}");
        assertThat(browser.post(CHANGES, change).body()).contains("\"balance\":19900.00}");
        ledgerAddsUp();
    }

    @Test
    void neverGoesBelowZero() throws Exception {
        var browser = player("alice");
        assertThat(browser.post(CHANGES, change("-20000.01")).statusCode()).isEqualTo(409);
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":20000.00}");
        assertThat(browser.post(CHANGES, change("-20000")).body()).contains("\"balance\":0.00}");
        ledgerAddsUp();
    }

    @Test
    void manyChangesAtOnceAllCount() throws Exception {
        var browser = player("alice");
        var bets = new ArrayList<CompletableFuture<Integer>>();
        for (int i = 0; i < 24; i++) {
            bets.add(CompletableFuture.supplyAsync(() -> {
                try {
                    return browser.post(CHANGES, change("-1000")).statusCode();
                } catch (Exception exception) {
                    throw new IllegalStateException(exception);
                }
            }));
        }
        var statuses = bets.stream().map(CompletableFuture::join).toList();
        assertThat(statuses).filteredOn(status -> status == 200).hasSize(20);
        assertThat(statuses).filteredOn(status -> status == 409).hasSize(4);
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":0.00}");
        ledgerAddsUp();
    }

    @Test
    void refillsOnlyAnEmptyWallet() throws Exception {
        var browser = player("alice");
        browser.post(CHANGES, change("-19990"));
        var refused = browser.post("/api/wallet/refill", "");
        assertThat(refused.statusCode()).isEqualTo(409);
        assertThat(refused.body()).contains("You can top up once your balance is below $10.");
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":10.00}");
        browser.post(CHANGES, change("-7.5"));
        assertThat(browser.post("/api/wallet/refill", "").body()).contains("\"balance\":20000.00}");
        ledgerAddsUp();
    }

    @Test
    void everyoneHasTheirOwn() throws Exception {
        var alice = player("alice");
        var bob = player("bob");
        var id = UUID.randomUUID();
        alice.post(CHANGES, change(id, "-500"));
        // The same id from someone else is another change.
        assertThat(bob.post(CHANGES, change(id, "-1")).body()).contains("\"balance\":19999.00}");
        assertThat(alice.get("/api/wallet").body()).contains("\"balance\":19500.00}");
        ledgerAddsUp();
    }

    @Test
    void refusesGuestsAndNonsense() throws Exception {
        assertThat(visitor().get("/api/wallet").statusCode()).isEqualTo(401);
        assertThat(visitor().post(CHANGES, change("5")).statusCode()).isIn(401, 403);
        var browser = player("alice");
        for (var amount : new String[] {"0.001", "1e12", "\"lots\"", "null"}) {
            assertThat(browser.post(CHANGES, change(amount)).statusCode()).as(amount).isEqualTo(400);
        }
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":20000.00}");
    }

    @Test
    void aRefusedRegistrationLeavesNoWallet() throws Exception {
        player("alice");
        visitor().post("/api/auth/register", account("alice", "other@example.com", "correct horse"));
        assertThat(jdbc.queryForObject("select count(*) from wallet", Long.class)).isEqualTo(1);
    }
}
