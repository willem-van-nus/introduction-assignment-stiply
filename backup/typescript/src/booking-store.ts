import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import {
  Booking,
  CreateBookingInput,
  normalizeCreateBookingInput,
  validateCreateBookingInput,
} from "./domain.js";

export type CreateBookingResult =
  | { status: "created"; booking: Booking }
  | { status: "conflict"; code: "ROOM_TIME_CONFLICT"; message: string }
  | { status: "invalid"; code: "INVALID_INPUT"; message: string }
  | { status: "idempotency_conflict"; code: "IDEMPOTENCY_CONFLICT"; message: string };

function requestHash(input: CreateBookingInput): string {
  const payload = [
    input.roomId,
    input.requesterId,
    input.startUtc,
    input.endUtc,
  ].join("|");
  return createHash("sha256").update(payload).digest("hex");
}

export function createBookingStore(filename: string) {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA foreign_keys = ON;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      capacity INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      requester_id TEXT NOT NULL,
      start_utc TEXT NOT NULL,
      end_utc TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Confirmed',
      idempotency_key TEXT NOT NULL,
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS bookings_idempotency_key
      ON bookings(idempotency_key);

    CREATE INDEX IF NOT EXISTS bookings_room_interval
      ON bookings(room_id, start_utc, end_utc);

    CREATE TABLE IF NOT EXISTS idempotency_requests (
      idempotency_key TEXT PRIMARY KEY,
      request_hash TEXT NOT NULL,
      booking_id TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id)
    );

    CREATE TRIGGER IF NOT EXISTS prevent_booking_overlap_insert
    BEFORE INSERT ON bookings
    WHEN EXISTS (
      SELECT 1 FROM bookings existing
      WHERE existing.room_id = NEW.room_id
        AND existing.status != 'Cancelled'
        AND NEW.start_utc < existing.end_utc
        AND existing.start_utc < NEW.end_utc
    )
    BEGIN
      SELECT RAISE(ABORT, 'ROOM_TIME_CONFLICT');
    END;

    CREATE TRIGGER IF NOT EXISTS prevent_booking_overlap_update
    BEFORE UPDATE OF room_id, start_utc, end_utc, status ON bookings
    WHEN NEW.status != 'Cancelled'
      AND EXISTS (
        SELECT 1 FROM bookings existing
        WHERE existing.id != NEW.id
          AND existing.room_id = NEW.room_id
          AND existing.status != 'Cancelled'
          AND NEW.start_utc < existing.end_utc
          AND existing.start_utc < NEW.end_utc
      )
    BEGIN
      SELECT RAISE(ABORT, 'ROOM_TIME_CONFLICT');
    END;
  `);

  const seedRoom = db.prepare(
    "INSERT OR IGNORE INTO rooms(id, name, capacity) VALUES (?, ?, ?)",
  );
  seedRoom.run("room-a", "Room A", 8);
  seedRoom.run("room-b", "Room B", 12);
  seedRoom.run("room-c", "Room C", 6);

  const findIdempotency = db.prepare(`
    SELECT request_hash, booking_id
    FROM idempotency_requests
    WHERE idempotency_key = ?
  `);
  const findBooking = db.prepare(`
    SELECT id, room_id AS roomId, requester_id AS requesterId,
           start_utc AS startUtc, end_utc AS endUtc,
           status, idempotency_key AS idempotencyKey
    FROM bookings
    WHERE id = ?
  `);

  const insertBooking = db.prepare(`
    INSERT INTO bookings(
      id, room_id, requester_id, start_utc, end_utc, status, idempotency_key
    ) VALUES (?, ?, ?, ?, ?, 'Confirmed', ?)
  `);
  const insertIdempotency = db.prepare(`
    INSERT INTO idempotency_requests(idempotency_key, request_hash, booking_id)
    VALUES (?, ?, ?)
  `);
  const findRoom = db.prepare("SELECT id FROM rooms WHERE id = ?");

  const create = (input: CreateBookingInput): CreateBookingResult => {
    const validationError = validateCreateBookingInput(input);
    if (validationError) {
      return { status: "invalid", code: "INVALID_INPUT", message: validationError };
    }
    const normalizedInput = normalizeCreateBookingInput(input);
    if (!findRoom.get(normalizedInput.roomId)) {
      return { status: "invalid", code: "INVALID_INPUT", message: "Unknown roomId" };
    }

    db.exec("BEGIN IMMEDIATE");
    try {
      const existing = findIdempotency.get(normalizedInput.idempotencyKey) as
      | { request_hash: string; booking_id: string }
      | undefined;
      if (existing) {
        if (existing.request_hash !== requestHash(normalizedInput)) {
          db.exec("ROLLBACK");
          return {
            status: "idempotency_conflict",
            code: "IDEMPOTENCY_CONFLICT",
            message: "Idempotency key is already used for a different request",
          };
        }
        const booking = findBooking.get(existing.booking_id) as unknown as Booking;
        db.exec("COMMIT");
        return { status: "created", booking };
      }

      const id = randomUUID();
      try {
        insertBooking.run(
          id,
          normalizedInput.roomId,
          normalizedInput.requesterId,
          normalizedInput.startUtc,
          normalizedInput.endUtc,
          normalizedInput.idempotencyKey,
        );
        insertIdempotency.run(
          normalizedInput.idempotencyKey,
          requestHash(normalizedInput),
          id,
        );
      } catch (error) {
        if (error instanceof Error && error.message.includes("ROOM_TIME_CONFLICT")) {
          db.exec("ROLLBACK");
          return {
            status: "conflict",
            code: "ROOM_TIME_CONFLICT",
            message: "The room is already booked for the requested time",
          };
        }
        db.exec("ROLLBACK");
        throw error;
      }

      const booking = findBooking.get(id) as unknown as Booking;
      db.exec("COMMIT");
      return { status: "created", booking };
    } catch (error) {
      try {
        db.exec("ROLLBACK");
      } catch {
        // Preserve the original error if transaction cleanup also fails.
      }
      throw error;
    }
  };

  return {
    create,
    listRooms: () => db.prepare(
      "SELECT id, name, capacity FROM rooms ORDER BY id",
    ).all(),
    listBookings: (roomId?: string) => roomId
      ? db.prepare(`
          SELECT id, room_id AS roomId, requester_id AS requesterId,
                 start_utc AS startUtc, end_utc AS endUtc,
                 status, idempotency_key AS idempotencyKey
          FROM bookings WHERE room_id = ? AND status != 'Cancelled'
          ORDER BY start_utc
        `).all(roomId)
      : db.prepare(`
          SELECT id, room_id AS roomId, requester_id AS requesterId,
                 start_utc AS startUtc, end_utc AS endUtc,
                 status, idempotency_key AS idempotencyKey
          FROM bookings WHERE status != 'Cancelled'
          ORDER BY start_utc
        `).all(),
    close: () => db.close(),
  };
}
