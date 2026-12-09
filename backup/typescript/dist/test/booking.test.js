import { describe, expect, it } from "vitest";
import { overlaps } from "../src/domain.js";
import { createBookingStore } from "../src/booking-store.js";
import { createApp } from "../src/api.js";
describe("half-open booking intervals", () => {
    it("rejects timezone-less timestamps", () => {
        const store = createBookingStore(":memory:");
        expect(store.create({
            roomId: "room-a",
            requesterId: "user-1",
            startUtc: "2026-12-09T10:00:00",
            endUtc: "2026-12-09T11:00:00",
            idempotencyKey: "timezone-less",
        })).toMatchObject({
            status: "invalid",
            code: "INVALID_INPUT",
        });
    });
    it("rejects impossible calendar dates", () => {
        const store = createBookingStore(":memory:");
        expect(store.create({
            roomId: "room-a",
            requesterId: "user-1",
            startUtc: "2026-02-30T10:00:00Z",
            endUtc: "2026-02-30T11:00:00Z",
            idempotencyKey: "impossible-date",
        })).toMatchObject({
            status: "invalid",
            code: "INVALID_INPUT",
        });
    });
    it("detects overlapping intervals", () => {
        expect(overlaps("2026-12-09T10:00:00Z", "2026-12-09T11:00:00Z", "2026-12-09T10:30:00Z", "2026-12-09T12:00:00Z")).toBe(true);
    });
    it("allows adjacent bookings", () => {
        expect(overlaps("2026-12-09T10:00:00Z", "2026-12-09T11:00:00Z", "2026-12-09T11:00:00Z", "2026-12-09T12:00:00Z")).toBe(false);
    });
});
describe("BookingStore", () => {
    it("rejects overlapping bookings even after a race", () => {
        const store = createBookingStore(":memory:");
        expect(store.create({
            roomId: "room-a",
            requesterId: "user-1",
            startUtc: "2026-12-09T10:00:00Z",
            endUtc: "2026-12-09T11:00:00Z",
            idempotencyKey: "request-1",
        })).toMatchObject({ status: "created" });
        expect(store.create({
            roomId: "room-a",
            requesterId: "user-2",
            startUtc: "2026-12-09T10:30:00Z",
            endUtc: "2026-12-09T11:30:00Z",
            idempotencyKey: "request-2",
        })).toMatchObject({ status: "conflict" });
    });
    it("allows back-to-back bookings", () => {
        const store = createBookingStore(":memory:");
        store.create({
            roomId: "room-b",
            requesterId: "user-1",
            startUtc: "2026-12-09T10:00:00Z",
            endUtc: "2026-12-09T11:00:00Z",
            idempotencyKey: "request-1",
        });
        expect(store.create({
            roomId: "room-b",
            requesterId: "user-2",
            startUtc: "2026-12-09T11:00:00Z",
            endUtc: "2026-12-09T12:00:00Z",
            idempotencyKey: "request-2",
        })).toMatchObject({ status: "created" });
    });
    it("returns the original result for an identical idempotency key", () => {
        const store = createBookingStore(":memory:");
        const input = {
            roomId: "room-c",
            requesterId: "user-1",
            startUtc: "2026-12-09T10:00:00Z",
            endUtc: "2026-12-09T11:00:00Z",
            idempotencyKey: "request-1",
        };
        const first = store.create(input);
        const replay = store.create(input);
        expect(replay).toEqual(first);
    });
    it("rejects mismatched replay for an existing idempotency key", () => {
        const store = createBookingStore(":memory:");
        store.create({
            roomId: "room-c",
            requesterId: "user-1",
            startUtc: "2026-12-09T10:00:00Z",
            endUtc: "2026-12-09T11:00:00Z",
            idempotencyKey: "request-1",
        });
        expect(store.create({
            roomId: "room-c",
            requesterId: "user-2",
            startUtc: "2026-12-09T10:00:00Z",
            endUtc: "2026-12-09T11:00:00Z",
            idempotencyKey: "request-1",
        })).toMatchObject({ status: "idempotency_conflict" });
    });
    it("normalizes offset timestamps and detects overlap by UTC instant", () => {
        const store = createBookingStore(":memory:");
        expect(store.create({
            roomId: "room-a",
            requesterId: "user-1",
            startUtc: "2026-12-09T10:00:00+02:00",
            endUtc: "2026-12-09T11:00:00+02:00",
            idempotencyKey: "request-offset-1",
        })).toMatchObject({
            status: "created",
            booking: {
                startUtc: "2026-12-09T08:00:00.000Z",
                endUtc: "2026-12-09T09:00:00.000Z",
            },
        });
        expect(store.create({
            roomId: "room-a",
            requesterId: "user-2",
            startUtc: "2026-12-09T08:30:00Z",
            endUtc: "2026-12-09T09:30:00Z",
            idempotencyKey: "request-offset-2",
        })).toMatchObject({ status: "conflict" });
    });
});
describe("booking API", () => {
    it("returns conflict for an overlapping request", async () => {
        const { app, store } = createApp(":memory:");
        const server = app.listen(0);
        const address = server.address();
        if (!address || typeof address === "string") {
            throw new Error("Expected a TCP server address");
        }
        const baseUrl = `http://127.0.0.1:${address.port}`;
        try {
            const first = await fetch(`${baseUrl}/bookings`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Idempotency-Key": "api-request-1",
                },
                body: JSON.stringify({
                    roomId: "room-a",
                    requesterId: "user-1",
                    startUtc: "2026-12-09T10:00:00Z",
                    endUtc: "2026-12-09T11:00:00Z",
                }),
            });
            expect(first.status).toBe(201);
            const second = await fetch(`${baseUrl}/bookings`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Idempotency-Key": "api-request-2",
                },
                body: JSON.stringify({
                    roomId: "room-a",
                    requesterId: "user-2",
                    startUtc: "2026-12-09T10:30:00Z",
                    endUtc: "2026-12-09T11:30:00Z",
                }),
            });
            expect(second.status).toBe(409);
            await expect(second.json()).resolves.toMatchObject({
                code: "ROOM_TIME_CONFLICT",
            });
        }
        finally {
            await new Promise((resolve, reject) => {
                server.close((error) => error ? reject(error) : resolve());
            });
            store.close();
        }
    });
});
