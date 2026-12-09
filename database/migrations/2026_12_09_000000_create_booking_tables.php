<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rooms', function (Blueprint $table): void {
            $table->string('id')->primary();
            $table->string('name');
            $table->unsignedInteger('capacity');
        });

        Schema::create('bookings', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('room_id');
            $table->string('requester_id');
            $table->string('start_utc');
            $table->string('end_utc');
            $table->string('status')->default('Confirmed');
            $table->string('idempotency_key')->unique();
            $table->foreign('room_id')->references('id')->on('rooms');
            $table->index(['room_id', 'start_utc', 'end_utc']);
        });

        Schema::create('idempotency_requests', function (Blueprint $table): void {
            $table->string('idempotency_key')->primary();
            $table->string('request_hash');
            $table->uuid('booking_id');
            $table->foreign('booking_id')->references('id')->on('bookings');
        });

        DB::table('rooms')->insert([
            ['id' => 'room-a', 'name' => 'Room A', 'capacity' => 8],
            ['id' => 'room-b', 'name' => 'Room B', 'capacity' => 12],
            ['id' => 'room-c', 'name' => 'Room C', 'capacity' => 6],
        ]);

        if (DB::getDriverName() === 'sqlite') {
            DB::unprepared(<<<'SQL'
                CREATE TRIGGER prevent_booking_overlap_insert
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
                END
                SQL);
            DB::unprepared(<<<'SQL'
                CREATE TRIGGER prevent_booking_overlap_update
                BEFORE UPDATE OF room_id, start_utc, end_utc, status ON bookings
                WHEN NEW.status != 'Cancelled' AND EXISTS (
                    SELECT 1 FROM bookings existing
                    WHERE existing.id != NEW.id
                      AND existing.room_id = NEW.room_id
                      AND existing.status != 'Cancelled'
                      AND NEW.start_utc < existing.end_utc
                      AND existing.start_utc < NEW.end_utc
                )
                BEGIN
                    SELECT RAISE(ABORT, 'ROOM_TIME_CONFLICT');
                END
                SQL);
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'sqlite') {
            DB::unprepared('DROP TRIGGER IF EXISTS prevent_booking_overlap_insert');
            DB::unprepared('DROP TRIGGER IF EXISTS prevent_booking_overlap_update');
        }

        Schema::dropIfExists('idempotency_requests');
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('rooms');
    }
};
