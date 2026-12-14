# Interview assignment

## Meeting room booking API

The core implementation is a Laravel HTTP API backed by SQLite and run in Docker.

Run the local testing app:

```bash
docker compose up --build
```

Requires Docker with Compose. The API listens on `http://localhost:3000`; its SQLite data persists in the `app-data` Docker volume. The container includes Composer development dependencies and PHPUnit. Run the suite with:

```bash
docker exec -it interview-app-1 php artisan test
```

Tests use the in-memory SQLite database configured in `phpunit.xml`, so they do not modify the persistent app database.

The database schema is created by a single migration. To add the example rooms and bookings, run:

```bash
docker compose exec app php artisan db:seed
```

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `GET` | `/rooms` | List rooms |
| `GET` | `/bookings?roomId=1` | List active bookings, optionally for a room |
| `POST` | `/bookings` | Create a confirmed booking |

`POST /bookings` requires an `Idempotency-Key` header and a JSON body with `roomId`, `requesterId`, `startUtc`, and `endUtc`. `startUtc` and `endUtc` are ISO UTC timestamps. Overlapping active bookings return `409` with `ROOM_TIME_CONFLICT`; back-to-back intervals are allowed.
