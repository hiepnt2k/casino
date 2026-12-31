-- The last day the player collected the daily bonus, and how many days in a row that makes.
ALTER TABLE wallet ADD COLUMN bonus_day DATE;
ALTER TABLE wallet ADD COLUMN bonus_streak INTEGER NOT NULL DEFAULT 0;

ALTER TABLE wallet_change DROP CONSTRAINT wallet_change_kind_check;
ALTER TABLE wallet_change ADD CONSTRAINT wallet_change_kind_check
    CHECK (kind IN ('opening', 'play', 'refill', 'daily'));
