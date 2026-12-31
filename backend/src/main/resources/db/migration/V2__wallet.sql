-- One wallet for each account. The database itself refuses a balance below zero.
CREATE TABLE wallet (
    account_id BIGINT         PRIMARY KEY REFERENCES accounts (id) ON DELETE CASCADE,
    balance    NUMERIC(14, 2) NOT NULL CHECK (balance >= 0),
    updated_at TIMESTAMPTZ    NOT NULL DEFAULT now()
);

-- Every change of a balance. The id comes from the browser, so a change that is sent twice counts once.
CREATE TABLE wallet_change (
    account_id    BIGINT         NOT NULL REFERENCES wallet (account_id) ON DELETE CASCADE,
    id            UUID           NOT NULL,
    kind          VARCHAR(10)    NOT NULL CHECK (kind IN ('opening', 'play', 'refill')),
    amount        NUMERIC(14, 2) NOT NULL,
    balance_after NUMERIC(14, 2) NOT NULL,
    created_at    TIMESTAMPTZ    NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, id)
);

CREATE INDEX wallet_change_by_time ON wallet_change (account_id, created_at);

-- Accounts from before there were wallets get the same start as new ones.
INSERT INTO wallet (account_id, balance) SELECT id, 20000 FROM accounts;
INSERT INTO wallet_change (account_id, id, kind, amount, balance_after)
    SELECT account_id, gen_random_uuid(), 'opening', balance, balance FROM wallet;
