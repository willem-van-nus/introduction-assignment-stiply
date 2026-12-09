<?php

namespace App\Services;

use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BookingService
{
    public function rooms(): array
    {
        return DB::table('rooms')
            ->select('id', 'name', 'capacity')
            ->orderBy('id')
            ->get()
            ->all();
    }

    public function list(?string $roomId): array
    {
        $query = DB::table('bookings')
            ->select(
                'id',
                'room_id as roomId',
                'requester_id as requesterId',
                'start_utc as startUtc',
                'end_utc as endUtc',
                'status',
                'idempotency_key as idempotencyKey',
            )
            ->where('status', '!=', 'Cancelled')
            ->orderBy('start_utc');

        if ($roomId !== null) {
            $query->where('room_id', $roomId);
        }

        return $query->get()->all();
    }

    public function create(array $input): array
    {
        $validationError = $this->validate($input);
        if ($validationError !== null) {
            return $this->error(400, 'INVALID_INPUT', $validationError);
        }

        $input['startUtc'] = $this->normalize($input['startUtc']);
        $input['endUtc'] = $this->normalize($input['endUtc']);

        if (!DB::table('rooms')->where('id', $input['roomId'])->exists()) {
            return $this->error(400, 'INVALID_INPUT', 'Unknown roomId');
        }

        try {
            return DB::transaction(function () use ($input): array {
                DB::table('rooms')
                    ->where('id', $input['roomId'])
                    ->lockForUpdate()
                    ->first();

                $existing = DB::table('idempotency_requests')
                    ->where('idempotency_key', $input['idempotencyKey'])
                    ->first();

                $requestHash = $this->requestHash($input);
                if ($existing) {
                    if ($existing->request_hash !== $requestHash) {
                        return $this->error(
                            409,
                            'IDEMPOTENCY_CONFLICT',
                            'Idempotency key is already used for a different request',
                        );
                    }

                    return [
                        'status' => 201,
                        'body' => $this->find($existing->booking_id),
                    ];
                }

                $overlap = DB::table('bookings')
                    ->where('room_id', $input['roomId'])
                    ->where('status', '!=', 'Cancelled')
                    ->where('start_utc', '<', $input['endUtc'])
                    ->where('end_utc', '>', $input['startUtc'])
                    ->exists();

                if ($overlap) {
                    return $this->error(
                        409,
                        'ROOM_TIME_CONFLICT',
                        'The room is already booked for the requested time',
                    );
                }

                $id = (string) Str::uuid();
                DB::table('bookings')->insert([
                    'id' => $id,
                    'room_id' => $input['roomId'],
                    'requester_id' => $input['requesterId'],
                    'start_utc' => $input['startUtc'],
                    'end_utc' => $input['endUtc'],
                    'status' => 'Confirmed',
                    'idempotency_key' => $input['idempotencyKey'],
                ]);
                DB::table('idempotency_requests')->insert([
                    'idempotency_key' => $input['idempotencyKey'],
                    'request_hash' => $requestHash,
                    'booking_id' => $id,
                ]);

                return ['status' => 201, 'body' => $this->find($id)];
            });
        } catch (QueryException $exception) {
            if (str_contains($exception->getMessage(), 'ROOM_TIME_CONFLICT')) {
                return $this->error(
                    409,
                    'ROOM_TIME_CONFLICT',
                    'The room is already booked for the requested time',
                );
            }

            throw $exception;
        }
    }

    private function validate(array $input): ?string
    {
        if (
            !is_string($input['roomId'] ?? null) || $input['roomId'] === ''
            || !is_string($input['requesterId'] ?? null) || $input['requesterId'] === ''
            || !is_string($input['idempotencyKey'] ?? null) || $input['idempotencyKey'] === ''
        ) {
            return 'roomId, requesterId, and idempotencyKey are required';
        }

        $pattern = '/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/';
        $start = is_string($input['startUtc'] ?? null)
            ? preg_match($pattern, $input['startUtc'], $startMatches)
            : false;
        $end = is_string($input['endUtc'] ?? null)
            ? preg_match($pattern, $input['endUtc'], $endMatches)
            : false;

        if (!$start || !$end) {
            return 'startUtc and endUtc must include an explicit UTC offset or Z';
        }

        foreach ([$startMatches, $endMatches] as $matches) {
            [$year, $month, $day, $hour, $minute, $second] = array_map(
                'intval',
                array_slice($matches, 1, 6),
            );
            $offset = $matches[7];
            if (
                !checkdate($month, $day, $year)
                || $hour > 23
                || $minute > 59
                || $second > 59
            ) {
                return 'startUtc and endUtc must contain a valid calendar date and time';
            }
            if (
                $offset !== 'Z'
                && ((int) substr($offset, 1, 2) > 23 || (int) substr($offset, 4, 2) > 59)
            ) {
                return 'startUtc and endUtc must be valid ISO timestamps';
            }
        }

        try {
            $startTime = new DateTimeImmutable($input['startUtc']);
            $endTime = new DateTimeImmutable($input['endUtc']);
        } catch (\Exception) {
            return 'startUtc and endUtc must be valid ISO timestamps';
        }

        if ($startTime >= $endTime) {
            return 'endUtc must be after startUtc';
        }

        return null;
    }

    private function normalize(string $timestamp): string
    {
        return (new DateTimeImmutable($timestamp))
            ->setTimezone(new DateTimeZone('UTC'))
            ->format('Y-m-d\TH:i:s.v\Z');
    }

    private function requestHash(array $input): string
    {
        return hash('sha256', implode('|', [
            $input['roomId'],
            $input['requesterId'],
            $input['startUtc'],
            $input['endUtc'],
        ]));
    }

    private function find(string $id): object
    {
        return DB::table('bookings')
            ->select(
                'id',
                'room_id as roomId',
                'requester_id as requesterId',
                'start_utc as startUtc',
                'end_utc as endUtc',
                'status',
                'idempotency_key as idempotencyKey',
            )
            ->where('id', $id)
            ->first();
    }

    private function error(int $status, string $code, string $message): array
    {
        return [
            'status' => $status,
            'body' => ['code' => $code, 'message' => $message],
        ];
    }
}
