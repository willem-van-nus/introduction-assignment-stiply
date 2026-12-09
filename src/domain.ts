export type BookingStatus =
  | "Requested"
  | "Confirmed"
  | "Rejected"
  | "Cancelled"
  | "Completed"
  | "NoShow";

export interface CreateBookingInput {
  roomId: string;
  requesterId: string;
  startUtc: string;
  endUtc: string;
  idempotencyKey: string;
}

export interface Booking {
  id: string;
  roomId: string;
  requesterId: string;
  startUtc: string;
  endUtc: string;
  status: BookingStatus;
  idempotencyKey: string;
}

export function overlaps(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return startA < endB && startB < endA;
}

export function validateCreateBookingInput(input: CreateBookingInput): string | null {
  if (!input.roomId || !input.requesterId || !input.idempotencyKey) {
    return "roomId, requesterId, and idempotencyKey are required";
  }

  const isoUtcPattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
  if (!isoUtcPattern.test(input.startUtc) || !isoUtcPattern.test(input.endUtc)) {
    return "startUtc and endUtc must include an explicit UTC offset or Z";
  }

  const start = Date.parse(input.startUtc);
  const end = Date.parse(input.endUtc);
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return "startUtc and endUtc must be valid ISO timestamps";
  }
  if (start >= end) {
    return "endUtc must be after startUtc";
  }
  return null;
}

export function normalizeCreateBookingInput(
  input: CreateBookingInput,
): CreateBookingInput {
  return {
    ...input,
    startUtc: new Date(input.startUtc).toISOString(),
    endUtc: new Date(input.endUtc).toISOString(),
  };
}
