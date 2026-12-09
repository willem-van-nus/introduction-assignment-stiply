import express from "express";
import { createBookingStore } from "./booking-store.js";
export function createApp(databaseFilename = ":memory:") {
    const app = express();
    const store = createBookingStore(databaseFilename);
    app.use(express.json());
    app.get("/health", (_request, response) => {
        response.json({ status: "ok" });
    });
    app.get("/rooms", (_request, response) => {
        response.json(store.listRooms());
    });
    app.get("/bookings", (request, response) => {
        const roomId = typeof request.query.roomId === "string"
            ? request.query.roomId
            : undefined;
        response.json(store.listBookings(roomId));
    });
    app.post("/bookings", (request, response) => {
        const idempotencyKey = request.header("Idempotency-Key");
        if (!idempotencyKey) {
            response.status(400).json({
                code: "MISSING_IDEMPOTENCY_KEY",
                message: "Idempotency-Key header is required",
            });
            return;
        }
        const result = store.create({
            roomId: request.body.roomId,
            requesterId: request.body.requesterId,
            startUtc: request.body.startUtc,
            endUtc: request.body.endUtc,
            idempotencyKey,
        });
        if (result.status === "created") {
            response.status(201).json(result.booking);
            return;
        }
        if (result.status === "conflict") {
            response.status(409).json({ code: result.code, message: result.message });
            return;
        }
        if (result.status === "idempotency_conflict") {
            response.status(409).json({ code: result.code, message: result.message });
            return;
        }
        response.status(400).json({ code: result.code, message: result.message });
    });
    return { app, store };
}
