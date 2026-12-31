-- For the player's list of transactions: which game the money went to or came from.
-- Empty for the opening money, for refills and for what happened before this column.
ALTER TABLE wallet_change ADD COLUMN game VARCHAR(10)
    CHECK (game IN ('poker', 'blackjack', 'baccarat', 'roulette', 'craps', 'slots', 'bingo'));

-- The order in which things happened. Changes of one wallet wait for each other, so this never goes backwards.
ALTER TABLE wallet_change ADD COLUMN seq BIGINT GENERATED ALWAYS AS IDENTITY;

DROP INDEX wallet_change_by_time;
CREATE UNIQUE INDEX wallet_change_by_seq ON wallet_change (account_id, seq);

-- The time of the change itself, not of when its transaction began to wait for the wallet.
ALTER TABLE wallet_change ALTER COLUMN created_at SET DEFAULT clock_timestamp();
