package com.casino.api.wallet;

import com.casino.api.common.ApiException;
import com.casino.api.common.FieldException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The only place that writes balances. Each change locks its wallet, so changes happen one after the other. */
@Service
public class WalletService {

    static final BigDecimal STARTING_BALANCE = new BigDecimal("20000.00");
    /** The same number as in frontend/src/stores/walletStore.ts. */
    private static final BigDecimal BROKE_BELOW = BigDecimal.TEN;

    /** The daily bonus for each day in a row. After the last one it starts over. */
    static final List<BigDecimal> DAILY = Stream.of(500, 750, 1000, 1500, 2000, 3000, 5000).map(BigDecimal::valueOf).toList();

    /** Something that happened to a wallet. The game is null where none was played. */
    record Entry(long seq, String kind, String game, BigDecimal amount, BigDecimal balance, Instant at) {
    }

    /**
     * Day counts from 1: the one to collect when ready, otherwise the one collected today.
     * NextAt is when the following day begins.
     */
    record Daily(int day, boolean ready, List<BigDecimal> rewards, Instant nextAt) {
    }

    private record Bonus(LocalDate day, int streak) {
    }

    private final JdbcClient jdbc;
    /** Where midnight is when a new day begins for the daily bonus, the same for every player. */
    private final ZoneId zone;

    WalletService(JdbcClient jdbc, @Value("${casino.day-zone}") ZoneId zone) {
        this.jdbc = jdbc;
        this.zone = zone;
    }

    @Transactional
    public void open(long accountId) {
        jdbc.sql("insert into wallet (account_id, balance) values (?, ?)").params(accountId, STARTING_BALANCE).update();
        record(accountId, UUID.randomUUID(), "opening", null, STARTING_BALANCE, STARTING_BALANCE);
    }

    BigDecimal balance(long accountId) {
        return jdbc.sql("select balance from wallet where account_id = ?").param(accountId)
                .query(BigDecimal.class).optional().orElseThrow(ApiException::signedOut);
    }

    /** What happened before the given entry, the latest first. */
    List<Entry> history(long accountId, long before, int limit) {
        return jdbc.sql("""
                        select seq, kind, game, amount, balance_after, created_at from wallet_change
                        where account_id = ? and seq < ? order by seq desc limit ?
                        """)
                .params(accountId, before, limit)
                .query((row, number) -> new Entry(
                        row.getLong("seq"),
                        row.getString("kind"),
                        row.getString("game"),
                        row.getBigDecimal("amount"),
                        row.getBigDecimal("balance_after"),
                        row.getObject("created_at", OffsetDateTime.class).toInstant()))
                .list();
    }

    /** Adds a win or takes a bet. Answers with the balance, also when this change was already made before. */
    @Transactional
    BigDecimal change(long accountId, UUID id, String kind, String game, BigDecimal amount) {
        var balance = lock(accountId);
        boolean known = jdbc.sql("select exists (select 1 from wallet_change where account_id = ? and id = ?)")
                .params(accountId, id).query(Boolean.class).single();
        if (known) {
            return balance;
        }
        var next = balance.add(amount);
        if (next.signum() < 0) {
            throw new FieldException(HttpStatus.CONFLICT, "amount", "Your balance does not cover this.");
        }
        return write(accountId, id, kind, game, amount, next);
    }

    /** A fresh start, only for a wallet that is as good as empty. */
    @Transactional
    BigDecimal refill(long accountId) {
        var balance = lock(accountId);
        if (balance.compareTo(BROKE_BELOW) >= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "You can top up once your balance is below $" + BROKE_BELOW + ".");
        }
        return write(accountId, UUID.randomUUID(), "refill", null, STARTING_BALANCE.subtract(balance), STARTING_BALANCE);
    }

    Daily daily(long accountId) {
        return daily(accountId, LocalDate.now(zone));
    }

    private Daily daily(long accountId, LocalDate today) {
        var last = jdbc.sql("select bonus_day, bonus_streak from wallet where account_id = ?").param(accountId)
                .query((row, number) -> new Bonus(row.getObject("bonus_day", LocalDate.class), row.getInt("bonus_streak")))
                .optional().orElseThrow(ApiException::signedOut);
        var nextAt = today.plusDays(1).atStartOfDay(zone).toInstant();
        if (last.day() != null && !last.day().isBefore(today)) {
            return new Daily(last.streak(), false, DAILY, nextAt);
        }
        boolean inARow = today.minusDays(1).equals(last.day());
        return new Daily(inARow ? last.streak() % DAILY.size() + 1 : 1, true, DAILY, nextAt);
    }

    /** Pays the bonus of the day, once. */
    @Transactional
    Daily collectDaily(long accountId) {
        var balance = lock(accountId);
        var today = LocalDate.now(zone);
        var due = daily(accountId, today);
        if (!due.ready()) {
            throw new ApiException(HttpStatus.CONFLICT, "You already collected today's bonus.");
        }
        jdbc.sql("update wallet set bonus_day = ?, bonus_streak = ? where account_id = ?")
                .params(today, due.day(), accountId).update();
        var reward = DAILY.get(due.day() - 1);
        write(accountId, UUID.randomUUID(), "daily", null, reward, balance.add(reward));
        return new Daily(due.day(), false, DAILY, due.nextAt());
    }

    private BigDecimal lock(long accountId) {
        return jdbc.sql("select balance from wallet where account_id = ? for update")
                .param(accountId).query(BigDecimal.class).optional().orElseThrow(ApiException::signedOut);
    }

    private BigDecimal write(long accountId, UUID id, String kind, String game, BigDecimal amount, BigDecimal next) {
        jdbc.sql("update wallet set balance = ?, updated_at = now() where account_id = ?").params(next, accountId).update();
        record(accountId, id, kind, game, amount, next);
        return next;
    }

    private void record(long accountId, UUID id, String kind, String game, BigDecimal amount, BigDecimal after) {
        jdbc.sql("insert into wallet_change (account_id, id, kind, game, amount, balance_after) values (?, ?, ?, ?, ?, ?)")
                .params(accountId, id, kind, game, amount, after).update();
    }
}
