package com.casino.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class StatsTest extends ApiTest {

    static final String STATS = "/api/wallet/stats";

    Browser player(String name) throws Exception {
        var browser = visitor();
        browser.post("/api/auth/register", account(name, name + "@example.com", "correct horse"));
        return browser;
    }

    static void play(Browser browser, String game, String amount, boolean returned) throws Exception {
        var answer = browser.post("/api/wallet/changes", "{\"id\":\"%s\",\"game\":%s,\"amount\":%s,\"returned\":%s}"
                .formatted(UUID.randomUUID(), game == null ? null : "\"" + game + "\"", amount, returned));
        assertThat(answer.statusCode()).isEqualTo(200);
    }

    @Test
    void addsUpGamesAndFindsRecords() throws Exception {
        var alice = player("alice");
        play(alice, "craps", "-900", false);
        play(alice, "craps", "800", true);
        play(alice, "craps", "150", false);
        play(alice, "slots", "-20", false);
        play(alice, null, "-5", false);
        for (var amount : new String[] {"-10000", "27000", "-10000", "2610", "-10000"}) {
            play(alice, "poker", amount, false);
        }
        var body = alice.get(STATS).body();
        assertThat(body).contains(
                "{\"game\":\"craps\",\"bet\":100.00,\"paid\":150.00}",
                "{\"game\":\"poker\",\"bet\":30000.00,\"paid\":29610.00}",
                "{\"game\":\"slots\",\"bet\":20.00,\"paid\":0}",
                "{\"game\":null,\"bet\":5.00,\"paid\":0}",
                "\"highestBalance\":{\"game\":null,\"amount\":37025.00,",
                "\"biggestPayout\":{\"game\":\"poker\",\"amount\":27000.00,",
                "\"pokerEntries\":3",
                "\"pokerPrizes\":[{\"amount\":27000.00,\"times\":1},{\"amount\":2610.00,\"times\":1}]");
        assertThat(alice.get("/api/wallet/changes").body()).contains("\"kind\":\"return\"");
        // Nobody else's.
        assertThat(player("bob").get(STATS).body())
                .contains("\"games\":[]", "\"biggestPayout\":null", "\"pokerEntries\":0", "\"longestBonusStreak\":0");
        assertThat(visitor().get(STATS).statusCode()).isEqualTo(401);
    }

    @Test
    void findsTheLongestBonusStreak() throws Exception {
        var alice = player("alice");
        for (int daysAgo : new int[] {12, 11, 9, 8, 7, 6, 3}) {
            jdbc.update("""
                    insert into wallet_change (account_id, id, kind, amount, balance_after, created_at)
                    select account_id, gen_random_uuid(), 'daily', 500, 20000, now() - make_interval(days => ?) from wallet
                    """, daysAgo);
        }
        assertThat(alice.get(STATS).body()).contains("\"longestBonusStreak\":4");
    }

    @Test
    void drawsTheBalanceOverTime() throws Exception {
        var alice = player("alice");
        assertThat(alice.get(STATS + "/balance").body()).contains("\"balance\":20000.00");
        play(alice, "slots", "-1", false);
        play(alice, "slots", "1", true);
        // Even when everything happened within one stretch of time, it starts where the account did.
        play(alice, "slots", "-50", false);
        assertThat(alice.get(STATS + "/balance").body())
                .containsSubsequence("\"balance\":20000.00", "\"balance\":19950.00");
        play(alice, "slots", "50", true);

        play(alice, "slots", "-100", false);
        play(alice, "slots", "-100", false);
        jdbc.update("update wallet_change set created_at = now() - interval '40 days' where kind = 'opening'");
        jdbc.update("update wallet_change set created_at = now() - interval '3 days' where balance_after = 19900");
        // A range starts with the balance from before it.
        assertThat(alice.get(STATS + "/balance?range=DAY").body())
                .contains("19900.00", "19800.00").doesNotContain("20000.00");
        assertThat(alice.get(STATS + "/balance?range=WEEK").body())
                .containsSubsequence("20000.00", "19900.00", "19800.00");
        assertThat(alice.get(STATS + "/balance?range=ALL").body())
                .containsSubsequence("20000.00", "19900.00", "19800.00");
        ErrorTest.isProblem(alice.get(STATS + "/balance?range=YEAR"), 400, "");
    }

    @Test
    void aLongHistoryStaysASmallChart() throws Exception {
        var alice = player("alice");
        jdbc.update("update wallet_change set created_at = now() - interval '40 days'");
        jdbc.update("""
                insert into wallet_change (account_id, id, kind, amount, balance_after, created_at)
                select account_id, gen_random_uuid(), 'play', 1, i, now() - make_interval(mins => 30000 - i)
                from wallet, generate_series(1, 29999) i
                """);
        var body = alice.get(STATS + "/balance?range=MONTH").body();
        // 21 of the 30 days have something in them, so about that share of the 160 points.
        assertThat(body.split("\"balance\":", -1).length - 1).isBetween(105, 118);
        assertThat(body).contains("\"balance\":29999.00");
    }
}
