<?php

namespace Tests\Feature;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BookingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DatabaseSeeder::class);
    }

    public function test_it_lists_rooms_and_reports_health(): void
    {
        $this->getJson('/health')->assertOk()->assertExactJson(['status' => 'ok']);
        $this->getJson('/rooms')
            ->assertOk()
            ->assertJsonCount(3)
            ->assertJsonPath('0.id', 1)
            ->assertJsonPath('0.slug', 'room-a');
    }

    public function test_booking_responses_expose_integer_foreign_keys_and_slugs(): void
    {
        $first = $this->createBooking('ascending-1', 'alex.morgan', '10:00:00', '11:00:00')
            ->assertCreated();
        $second = $this->createBooking('ascending-2', 'sam.taylor', '11:00:00', '12:00:00')
            ->assertCreated();

        $firstId = $first->json('id');
        $this->assertIsInt($firstId);
        $this->assertSame($firstId + 1, $second->json('id'));
        $first->assertJsonPath('roomId', 1);
        $first->assertJsonPath('roomSlug', 'room-a');
        $first->assertJsonPath('requesterId', 1);
        $first->assertJsonPath('requesterSlug', 'alex.morgan');
        $this->assertDatabaseHas('bookings', [
            'id' => $firstId,
            'room_id' => 1,
            'requester_id' => 1,
        ]);
    }

    public function test_database_seeder_is_repeatable(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertDatabaseCount('users', 3);
        $this->assertDatabaseCount('rooms', 3);
        $this->assertDatabaseCount('bookings', 3);
        $this->assertDatabaseCount('idempotency_requests', 3);
    }

    public function test_it_rejects_unknown_requesters(): void
    {
        $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => 'unknown.user',
            'startUtc' => '2026-12-09T10:00:00Z',
            'endUtc' => '2026-12-09T11:00:00Z',
        ], ['Idempotency-Key' => 'unknown-requester'])
            ->assertBadRequest()
            ->assertJsonPath('code', 'INVALID_INPUT');
    }

    public function test_it_rejects_timestamps_without_a_timezone(): void
    {
        $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => 'alex.morgan',
            'startUtc' => '2026-12-09T10:00:00',
            'endUtc' => '2026-12-09T11:00:00',
        ], ['Idempotency-Key' => 'timezone-less'])
            ->assertBadRequest()
            ->assertJsonPath('code', 'INVALID_INPUT');
    }

    public function test_it_rejects_impossible_calendar_dates(): void
    {
        $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => 'alex.morgan',
            'startUtc' => '2026-02-30T10:00:00Z',
            'endUtc' => '2026-02-30T11:00:00Z',
        ], ['Idempotency-Key' => 'impossible-date'])
            ->assertBadRequest()
            ->assertJsonPath('code', 'INVALID_INPUT');
    }

    public function test_it_rejects_out_of_range_utc_offsets(): void
    {
        $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => 'alex.morgan',
            'startUtc' => '2026-12-09T10:00:00+24:00',
            'endUtc' => '2026-12-09T11:00:00Z',
        ], ['Idempotency-Key' => 'invalid-offset'])
            ->assertBadRequest()
            ->assertJsonPath('code', 'INVALID_INPUT');
    }

    public function test_it_rejects_overlaps_but_allows_back_to_back_bookings(): void
    {
        $this->createBooking('request-1', 'alex.morgan', '10:00:00', '11:00:00')
            ->assertCreated();

        $this->createBooking('request-2', 'sam.taylor', '10:30:00', '11:30:00')
            ->assertStatus(409)
            ->assertJsonPath('code', 'ROOM_TIME_CONFLICT')
            ->assertJsonPath('message', 'The room is already booked for the requested time');

        $this->createBooking('request-3', 'jordan.lee', '11:00:00', '12:00:00')
            ->assertCreated();
    }

    public function test_it_replays_identical_idempotent_requests_and_rejects_mismatches(): void
    {
        $first = $this->createBooking('replay-key', 'alex.morgan', '10:00:00', '11:00:00')
            ->assertCreated();

        $this->createBooking('replay-key', 'alex.morgan', '10:00:00', '11:00:00')
            ->assertCreated()
            ->assertExactJson($first->json());

        $this->createBooking('replay-key', 'sam.taylor', '10:00:00', '11:00:00')
            ->assertStatus(409)
            ->assertJsonPath('code', 'IDEMPOTENCY_CONFLICT');
    }

    public function test_it_normalizes_offset_timestamps_before_checking_conflicts(): void
    {
        $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => 'alex.morgan',
            'startUtc' => '2026-12-09T10:00:00+02:00',
            'endUtc' => '2026-12-09T11:00:00+02:00',
        ], ['Idempotency-Key' => 'offset-1'])
            ->assertCreated()
            ->assertJsonPath('startUtc', '2026-12-09T08:00:00.000Z')
            ->assertJsonPath('endUtc', '2026-12-09T09:00:00.000Z');

        $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => 'sam.taylor',
            'startUtc' => '2026-12-09T08:30:00Z',
            'endUtc' => '2026-12-09T09:30:00Z',
        ], ['Idempotency-Key' => 'offset-2'])
            ->assertStatus(409)
            ->assertJsonPath('code', 'ROOM_TIME_CONFLICT');
    }

    public function test_it_requires_an_idempotency_key(): void
    {
        $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => 'alex.morgan',
            'startUtc' => '2026-12-09T10:00:00Z',
            'endUtc' => '2026-12-09T11:00:00Z',
        ])->assertBadRequest()->assertJsonPath('code', 'MISSING_IDEMPOTENCY_KEY');
    }

    private function createBooking(
        string $key,
        string $requester,
        string $start,
        string $end,
    ) {
        return $this->postJson('/bookings', [
            'roomId' => 'room-a',
            'requesterId' => $requester,
            'startUtc' => "2026-12-09T{$start}Z",
            'endUtc' => "2026-12-09T{$end}Z",
        ], ['Idempotency-Key' => $key]);
    }
}
