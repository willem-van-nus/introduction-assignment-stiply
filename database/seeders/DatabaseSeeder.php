<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $users = [
                ['slug' => 'alex.morgan', 'name' => 'Alex Morgan'],
                ['slug' => 'sam.taylor', 'name' => 'Sam Taylor'],
                ['slug' => 'jordan.lee', 'name' => 'Jordan Lee'],
            ];

            foreach ($users as $user) {
                DB::table('users')->updateOrInsert(
                    ['slug' => $user['slug']],
                    ['name' => $user['name']],
                );
            }

            $rooms = [
                ['slug' => 'room-a', 'name' => 'Room A', 'capacity' => 8],
                ['slug' => 'room-b', 'name' => 'Room B', 'capacity' => 12],
                ['slug' => 'room-c', 'name' => 'Room C', 'capacity' => 6],
            ];

            foreach ($rooms as $room) {
                DB::table('rooms')->updateOrInsert(
                    ['slug' => $room['slug']],
                    ['name' => $room['name'], 'capacity' => $room['capacity']],
                );
            }

            $bookings = [
                [
                    'roomId' => 'room-a',
                    'requesterId' => 'alex.morgan',
                    'startUtc' => '2026-12-10T09:00:00.000Z',
                    'endUtc' => '2026-12-10T10:00:00.000Z',
                    'idempotencyKey' => 'sample-booking-2026-12-10-room-a',
                ],
                [
                    'roomId' => 'room-b',
                    'requesterId' => 'sam.taylor',
                    'startUtc' => '2026-12-10T11:00:00.000Z',
                    'endUtc' => '2026-12-10T12:00:00.000Z',
                    'idempotencyKey' => 'sample-booking-2026-12-10-room-b',
                ],
                [
                    'roomId' => 'room-c',
                    'requesterId' => 'jordan.lee',
                    'startUtc' => '2026-12-11T14:00:00.000Z',
                    'endUtc' => '2026-12-11T15:00:00.000Z',
                    'idempotencyKey' => 'sample-booking-2026-12-11-room-c',
                ],
            ];

            foreach ($bookings as $booking) {
                if (DB::table('bookings')->where('idempotency_key', $booking['idempotencyKey'])->exists()) {
                    continue;
                }

                $roomId = DB::table('rooms')
                    ->where('slug', $booking['roomId'])
                    ->value('id');
                $requesterId = DB::table('users')
                    ->where('slug', $booking['requesterId'])
                    ->value('id');
                $id = DB::table('bookings')->insertGetId([
                    'room_id' => $roomId,
                    'requester_id' => $requesterId,
                    'start_utc' => $booking['startUtc'],
                    'end_utc' => $booking['endUtc'],
                    'status' => 'Confirmed',
                    'idempotency_key' => $booking['idempotencyKey'],
                ]);

                DB::table('idempotency_requests')->insert([
                    'idempotency_key' => $booking['idempotencyKey'],
                    'request_hash' => hash('sha256', implode('|', [
                        $booking['roomId'],
                        $booking['requesterId'],
                        $booking['startUtc'],
                        $booking['endUtc'],
                    ])),
                    'booking_id' => $id,
                ]);
            }
        });
    }
}
