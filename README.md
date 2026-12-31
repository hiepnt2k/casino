# Casino

Web casino with Texas Hold'em, Blackjack, Baccarat, Roulette, Craps, Slots and Bingo. All games share one wallet.

| Folder | What it is |
| --- | --- |
| `frontend/` | The site: Next.js, React and Tailwind CSS |
| `backend/` | Accounts and wallets: Spring Boot 4 on Java 21, with PostgreSQL |

## Run

Backend, on port 8080. It needs Java 21 and Docker, and starts its own database on port 5436:

```bash
cd backend
./mvnw spring-boot:run
```

Frontend, on port 3000. Without the backend the pages open, but there is no money to play with:

```bash
cd frontend
npm install
npm run dev
```

The site passes everything under `/api` on to the backend. Set `API_URL` if that is not `http://localhost:8080`.

## Accounts

| Request | What it does |
| --- | --- |
| `POST /api/auth/register` | `username`, `email`, `password`. Creates the account and signs in |
| `POST /api/auth/login` | `login` (username or email), `password` |
| `POST /api/auth/logout` | Ends the session |
| `GET /api/auth/me` | The signed-in account, or `null` |
| `POST /api/account` | `username`, `email`. Changes the signed-in account |
| `POST /api/account/password` | `currentPassword`, `newPassword`. Signs out every other device |

Signing in sets an HttpOnly session cookie; sessions are kept in the database. Every POST must send the value of
the `XSRF-TOKEN` cookie in the header `X-XSRF-TOKEN`.

## Answers

Every success has the same shape. `message` is a text for the player, `data` is what was asked for, or `null`:

```json
{ "message": "Your password is changed.", "data": null }
```

In the code, return an `ApiResponse` from `common/`. The tables here list what is in `data`.

## Errors

Every refusal is a problem document (`application/problem+json`), also from Spring itself, from the security filters and
when the database is down:

```json
{ "status": 409, "title": "Conflict", "detail": "This username is taken.", "errors": { "username": "This username is taken." } }
```

`detail` is a text for the player, `errors` says what is wrong with single fields. In the code, throw `ApiException` or
`FieldException` from `common/`; `ApiErrors` does the rest. Anything unexpected becomes a 500 and its cause is only logged.

For any failed call, use `showError(error)` from `stores/toastStore.ts`: it shows `detail` in a toast. Forms also show
`errors` below the fields. A `fetch` never goes past `lib/api.ts`, which turns every failure into an `ApiError`.

## Wallets

Every account has one row in `wallet` and starts with 20,000. `wallet_change` lists everything that happened to it.
Guests have no money: they have to sign in to play.

| Request | What it does |
| --- | --- |
| `GET /api/wallet` | The balance |
| `GET /api/wallet/changes` | What happened, the latest first, 50 at a time. Ask again with `?before=` and the `next` of the last answer until that is `null` |
| `POST /api/wallet/changes` | `id` (a UUID), `game`, `amount` (negative for a bet), `returned` (true for a bet taken back before it was played). The same id counts once |
| `POST /api/wallet/refill` | Back to 20,000, only for a balance below 10, otherwise 409. The + in the header |
| `GET /api/wallet/daily` | Which day of the daily bonus it is, whether it is `ready`, and when the next one comes |
| `POST /api/wallet/daily` | Pays the bonus of the day, otherwise 409. The gift in the header |
| `GET /api/wallet/stats` | Bet and paid out for each game, and the player's records |
| `GET /api/wallet/stats/balance` | The balance over time for a chart. `?range=` is `DAY`, `WEEK`, `MONTH` or `ALL` |

The daily bonus grows for seven days in a row (`DAILY` in `WalletService.java`) and starts over after that or after a
missed day. Days begin at midnight in `casino.day-zone` (`application.yaml`), Vietnam unless changed.

The games still run in the browser, so the server believes the wins it is told. Fine for play money, not for real money.

## Database

Tables are created by the files in `backend/src/main/resources/db/migration`. Never change one that has run: add a new file.

Tests run against a real PostgreSQL in Docker: `cd backend && ./mvnw test`.

## Going live

Set `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD` for the backend, and
`COOKIE_SECURE=true` once the site is on https.
