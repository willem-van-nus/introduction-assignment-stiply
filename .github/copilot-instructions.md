# Copilot instructions

## Repository layout

- `backend/` is the Laravel 12 HTTP API. Run PHP and Docker commands from this directory.
- The implementation is intentionally small: HTTP routing and JSON responses are in `routes/api.php` and `app/Http/Controllers/`, while database queries and booking rules are in `app/Services/BookingService.php`.
- `frontend/` is not implemented in the current repository.
- `sessions/` contains local interview-session logs and is git-ignored.

## Build and run

```bash
cd backend
docker compose up --build
```

The API is exposed at `http://localhost:3000`. Docker runs migrations on startup and persists SQLite data in the `app-data` volume.

For a one-off seed:

```bash
cd backend
docker compose exec app php artisan db:seed
```

The seeder is repeatable.

## Test and lint commands

The PHPUnit suite uses in-memory SQLite regardless of the persistent Docker database.

```bash
cd backend
php artisan test
composer test
```

Run one test file or a named test:

```bash
cd backend
php artisan test --filter=BookingTest
php artisan test tests/Feature/BookingTest.php
php artisan test --filter=test_it_rejects_overlaps_but_allows_back_to_back_bookings
```

Inside a running Docker Compose stack:

```bash
cd backend
docker compose exec app php artisan test
docker compose exec app php artisan test --filter=BookingTest
```

Shell scripts are checked in CI with:

```bash
shellcheck backend/new-session.sh backend/tests/*.sh
bash backend/tests/new-session.test.sh
```

PHP syntax can be checked with `php -l <file>`.

## Architecture and data conventions

- API routes: `GET /health`, `GET /rooms`, `GET /bookings`, and `POST /bookings`.
- `BookingController` validates only the presence of `Idempotency-Key`; `BookingService` owns booking input validation, timestamp normalization, conflict checks, and idempotency behavior.
- Public room and requester identifiers are slugs (for example `room-a` and `alex.morgan`), while API responses expose both integer foreign keys and their slugs.
- Booking timestamps are ISO 8601 strings with explicit offsets. `BookingService` normalizes them to UTC milliseconds in `Y-m-d\TH:i:s.v\Z` format before storage and conflict checks.
- A `POST /bookings` request requires `Idempotency-Key`. The key's request hash is stored in `idempotency_requests`; replaying the same request returns the original booking, while reuse with a different payload returns `409 IDEMPOTENCY_CONFLICT`.
- A booking overlaps only when intervals intersect; back-to-back intervals are allowed (`start < existing.end && existing.start < end`). SQLite also enforces this at insert/update time with migration triggers.
- Active means any status other than `Cancelled`. Preserve this status convention in list and overlap queries.
- The schema is the single migration in `database/migrations/2026_12_09_000000_create_booking_tables.php`. When changing booking constraints, update both the service logic and the SQLite triggers where relevant.
- Tests seed `DatabaseSeeder` in `setUp()` and use Laravel's `RefreshDatabase`; `phpunit.xml` forces an in-memory SQLite database, array cache/session/queue drivers, and testing environment.

## Interview-session convention

For `/grill-with-docs`, `/implement`, or requests to log or capture an interview, use the repository's interview-log skill. Keep verbatim records in the highest-numbered `backend/sessions/candidate-NN/` or create the next session with `cd backend && ./new-session.sh`; session files are local and must not be committed.
