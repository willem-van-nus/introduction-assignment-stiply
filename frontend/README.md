# Room bookings frontend

The React/Vite development server runs in its own Docker container on
`http://localhost:5173`. It proxies `/api` requests to the backend's published
`http://localhost:3000` port, so the two Compose projects can run independently
without browser CORS configuration.

Start the backend first, then start the frontend:

```bash
cd backend
docker compose up --build

# In another terminal
cd frontend
docker compose up --build
```

Seed example rooms, users, and bookings from the backend directory if needed:

```bash
docker compose exec app php artisan db:seed
```

The booking form uses the seeded requester slugs and sends an idempotency key
with every booking request. Use `docker compose down` in each directory to stop
that Compose project.
