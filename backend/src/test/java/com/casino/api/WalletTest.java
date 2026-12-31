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

    static final String DAILY = "/api/wallet/daily";

    /** As if the last bonus had been collected that many days earlier than it was. */
    void daysPass(int days) {
        jdbc.update("update wallet set bonus_day = bonus_day - ?", days);
    }

    @Test
    void paysMoreForEachDayInARowAndStartsOverAfterSeven() throws Exception {
        var browser = player("alice");
        assertThat(browser.get(DAILY).body()).contains("\"day\":1,\"ready\":true,\"rewards\":[500,750,1000,1500,2000,3000,5000]");
        int[] balances = {20500, 21250, 22250, 23750, 25750, 28750, 33750, 34250};
        for (int i = 0; i < balances.length; i++) {
            var body = browser.post(DAILY, "").body();
            assertThat(body).contains("\"balance\":" + balances[i] + ".00", "\"day\":" + (i % 7 + 1) + ",\"ready\":false");
            daysPass(1);
        }
        assertThat(browser.get(CHANGES).body()).contains("\"kind\":\"daily\"");
        ledgerAddsUp();
    }

    @Test
    void aMissedDayStartsTheBonusOver() throws Exception {
        var browser = player("alice");
        browser.post(DAILY, "");
        daysPass(1);
        assertThat(browser.get(DAILY).body()).contains("\"day\":2,\"ready\":true");
        daysPass(1);
        assertThat(browser.get(DAILY).body()).contains("\"day\":1,\"ready\":true");
        assertThat(browser.post(DAILY, "").body()).contains("\"balance\":21000.00");
    }

    @Test
    void paysTheDailyBonusOnceADay() throws Exception {
        var browser = player("alice");
        var tries = new ArrayList<CompletableFuture<Integer>>();
        for (int i = 0; i < 8; i++) {
            tries.add(CompletableFuture.supplyAsync(() -> {
                try {
                    return browser.post(DAILY, "").statusCode();
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            }));
        }
        assertThat(tries.stream().map(CompletableFuture::join)).containsOnlyOnce(200).containsOnly(200, 409);
        ErrorTest.isProblem(browser.post(DAILY, ""), 409, "You already collected today's bonus.");
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":20500.00}");
        // Everyone has their own.
        assertThat(player("bob").get(DAILY).body()).contains("\"ready\":true");
        assertThat(visitor().get(DAILY).statusCode()).isEqualTo(401);
        ledgerAddsUp();
    }

    @Test
    void listsWhatHappenedLatestFirst() throws Exception {
        var browser = player("alice");
        browser.post(CHANGES, "{\"id\":\"%s\",\"game\":\"slots\",\"amount\":-19995}".formatted(UUID.randomUUID()));
        browser.post("/api/wallet/refill", "");
        var body = browser.get(CHANGES).body();
        assertThat(body).containsSubsequence(
                "\"kind\":\"refill\",\"game\":null,\"amount\":19995.00,\"balance\":20000.00,\"at\":\"20",
                "\"kind\":\"play\",\"game\":\"slots\",\"amount\":-19995.00,\"balance\":5.00",
                "\"kind\":\"opening\",\"game\":null,\"amount\":20000.00,\"balance\":20000.00",
                "\"next\":null");
        // Nobody else sees it.
        assertThat(player("bob").get(CHANGES).body()).contains("opening").doesNotContain("slots", "refill");
        assertThat(visitor().get(CHANGES).statusCode()).isEqualTo(401);
    }

    @Test
    void listsLongHistoriesInPagesWithoutGapsOrRepeats() throws Exception {
        var browser = player("alice");
        for (int i = 1; i <= 104; i++) {
            browser.post(CHANGES, change("-" + i));
        }
        var amounts = new ArrayList<String>();
        var sizes = new ArrayList<Integer>();
        String next = "";
        while (next != null) {
            var body = browser.get(CHANGES + next).body();
            var found = java.util.regex.Pattern.compile("\"amount\":(-?\\d+)").matcher(body).results().map(m -> m.group(1)).toList();
            amounts.addAll(found);
            sizes.add(found.size());
            var more = java.util.regex.Pattern.compile("\"next\":(\\d+)").matcher(body);
            next = more.find() ? "?before=" + more.group(1) : null;
        }
        assertThat(sizes).containsExactly(50, 50, 5);
        assertThat(amounts).doesNotHaveDuplicates().startsWith("-104", "-103").endsWith("-2", "-1", "20000");
        ErrorTest.isProblem(browser.get(CHANGES + "?before=x"), 400, "");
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
        var unknown = browser.post(CHANGES, "{\"id\":\"%s\",\"game\":\"chess\",\"amount\":1}".formatted(UUID.randomUUID()));
        assertThat(unknown.statusCode()).isEqualTo(400);
        assertThat(browser.get("/api/wallet").body()).contains("\"balance\":20000.00}");
    }

    @Test
    void aRefusedRegistrationLeavesNoWallet() throws Exception {
        player("alice");
        visitor().post("/api/auth/register", account("alice", "other@example.com", "correct horse"));
        assertThat(jdbc.queryForObject("select count(*) from wallet", Long.class)).isEqualTo(1);
    }
}
