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
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
  const startMatch = input.startUtc.match(isoUtcPattern);
  const endMatch = input.endUtc.match(isoUtcPattern);
  if (!startMatch || !endMatch) {
    return "startUtc and endUtc must include an explicit UTC offset or Z";
  }
  if (
    !isValidCalendarTime(startMatch) ||
    !isValidCalendarTime(endMatch)
  ) {
    return "startUtc and endUtc must contain a valid calendar date and time";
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

function isValidCalendarTime(match: RegExpMatchArray): boolean {
  const [, yearText, monthText, dayText, hourText, minuteText, secondText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) {
    return false;
  }
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1];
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
