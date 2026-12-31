package com.casino.api.wallet;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;

/** What a wallet's history adds up to. Only reads. */
@Service
class StatsService {

    /** More points than this are not visible in a chart. */
    private static final int POINTS = 160;

    private static final Duration SHORTEST = Duration.ofHours(1);

    enum Range {
        DAY(Duration.ofDays(1)), WEEK(Duration.ofDays(7)), MONTH(Duration.ofDays(30)), ALL(null);

        private final Duration length;

        Range(Duration length) {
            this.length = length;
        }
    }

    /** The balance from this moment until the next point. */
    record Point(Instant at, BigDecimal balance) {
    }

    record Balances(Instant from, Instant to, List<Point> points) {
    }

    /** The game is null for what was played before games were written down. */
    record GameTotal(String game, BigDecimal bet, BigDecimal paid) {
    }

    /** The game is null as above, or because it is not about a game. */
    record Best(String game, BigDecimal amount, Instant at) {
    }

    record Prize(BigDecimal amount, int times) {
    }

    /** Biggest payout is null until something was won. */
    record Stats(
            List<GameTotal> games,
            Best highestBalance,
            Best biggestPayout,
            int pokerEntries,
            List<Prize> pokerPrizes,
            int longestBonusStreak) {
    }

    private final JdbcClient jdbc;
    private final ZoneId zone;

    StatsService(JdbcClient jdbc, @Value("${casino.day-zone}") ZoneId zone) {
        this.jdbc = jdbc;
        this.zone = zone;
    }

    Balances balances(long accountId, Range range) {
        var to = Instant.now();
        var opening = jdbc.sql("""
                        select created_at, balance_after from wallet_change where account_id = ? order by seq limit 1
                        """)
                .param(accountId).query(StatsService::point).single();
        var opened = opening.at();
        var from = range.length == null || opened.isAfter(to.minus(range.length)) ? opened : to.minus(range.length);
        // An account that was just made still gets a chart with some width.
        if (from.isAfter(to.minus(SHORTEST))) {
            from = to.minus(SHORTEST);
        }
        var start = from;
        var points = new ArrayList<Point>();
        jdbc.sql("""
                        select balance_after from wallet_change
                        where account_id = ? and created_at < ? order by seq desc limit 1
                        """)
                .params(accountId, utc(start)).query(BigDecimal.class).optional()
                .ifPresentOrElse(before -> points.add(new Point(start, before)), () -> points.add(opening));
        // Of each short stretch of time, how it ended.
        points.addAll(jdbc.sql("""
                        select distinct on (stretch) created_at, balance_after from (
                            select seq, created_at, balance_after, width_bucket(
                                extract(epoch from created_at), extract(epoch from cast(:from as timestamptz)),
                                extract(epoch from cast(:to as timestamptz)), :points) as stretch
                            from wallet_change where account_id = :account and created_at >= :from
                        ) changes order by stretch, seq desc
                        """)
                .param("from", utc(from)).param("to", utc(to)).param("points", POINTS).param("account", accountId)
                .query(StatsService::point).list());
        return new Balances(from, to, points);
    }

    Stats stats(long accountId) {
        var games = jdbc.sql("""
                        select game,
                            coalesce(-sum(amount) filter (where amount < 0 or kind = 'return'), 0) as bet,
                            coalesce(sum(amount) filter (where amount > 0 and kind = 'play'), 0) as paid
                        from wallet_change where account_id = ? and kind in ('play', 'return')
                        group by game order by game nulls last
                        """)
                .param(accountId)
                .query((row, number) ->
                        new GameTotal(row.getString("game"), row.getBigDecimal("bet"), row.getBigDecimal("paid")))
                .list();
        var highest = jdbc.sql("""
                        select null as game, balance_after as amount, created_at from wallet_change
                        where account_id = ? order by balance_after desc, seq limit 1
                        """)
                .param(accountId).query(StatsService::best).single();
        var payout = jdbc.sql("""
                        select game, amount, created_at from wallet_change
                        where account_id = ? and kind = 'play' and amount > 0 order by amount desc, seq limit 1
                        """)
                .param(accountId).query(StatsService::best).optional().orElse(null);
        int entries = jdbc.sql("""
                        select count(*) from wallet_change where account_id = ? and game = 'poker' and amount < 0
                        """)
                .param(accountId).query(Integer.class).single();
        var prizes = jdbc.sql("""
                        select amount, count(*) as times from wallet_change
                        where account_id = ? and game = 'poker' and amount > 0 group by amount order by amount desc
                        """)
                .param(accountId)
                .query((row, number) -> new Prize(row.getBigDecimal("amount"), row.getInt("times"))).list();
        // Days in a row minus their row number are all the same day, so each streak is one group.
        int streak = jdbc.sql("""
                        select coalesce(max(days), 0) from (
                            select count(*) as days from (
                                select day - cast(row_number() over (order by day) as integer) as streak from (
                                    select distinct cast(created_at at time zone :zone as date) as day
                                    from wallet_change where account_id = :account and kind = 'daily'
                                ) collected
                            ) numbered group by streak
                        ) streaks
                        """)
                .param("zone", zone.getId()).param("account", accountId).query(Integer.class).single();
        return new Stats(games, highest, payout, entries, prizes, streak);
    }

    private static Point point(ResultSet row, int number) throws SQLException {
        return new Point(instant(row, "created_at"), row.getBigDecimal("balance_after"));
    }

    private static Best best(ResultSet row, int number) throws SQLException {
        return new Best(row.getString("game"), row.getBigDecimal("amount"), instant(row, "created_at"));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        return row.getObject(column, OffsetDateTime.class).toInstant();
    }

    private static OffsetDateTime utc(Instant at) {
        return at.atOffset(ZoneOffset.UTC);
    }
}
