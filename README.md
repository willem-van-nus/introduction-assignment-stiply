# Interview assignment

## Meeting room booking API & frontend

The backend implementation is a Laravel HTTP API backed by SQLite and run in Docker.
The frontend implementation is with React/Vite and run in Docker.

### Backend

```bash
cd backend
docker compose up --build
docker exec -t backend-app-1 php artisan migrate
docker exec -t backend-app-1 php artisan db:seed
```

- The API listens on `http://localhost:3000`
- The SQLite data persists in teh `app-data` Docker volume.

To run tests, execute:

```bash
docker exec -it backend-app-1 php artisan test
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

### Frontend

```bash
cd frontend
docker compose up --build
```

The frontend listens on `http://localhost:5173`.
