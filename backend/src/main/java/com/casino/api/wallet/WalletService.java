package com.casino.api.wallet;

import com.casino.api.common.ApiException;
import com.casino.api.common.FieldException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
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

    /** Something that happened to a wallet. The game is null where none was played. */
    record Entry(long seq, String kind, String game, BigDecimal amount, BigDecimal balance, Instant at) {
    }

    private final JdbcClient jdbc;

    WalletService(JdbcClient jdbc) {
        this.jdbc = jdbc;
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
    BigDecimal change(long accountId, UUID id, String game, BigDecimal amount) {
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
        return write(accountId, id, "play", game, amount, next);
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
