-- A bet that was taken off the table again before it was played. It is not a win.
ALTER TABLE wallet_change DROP CONSTRAINT wallet_change_kind_check;
ALTER TABLE wallet_change ADD CONSTRAINT wallet_change_kind_check
    CHECK (kind IN ('opening', 'play', 'return', 'refill', 'daily'));
