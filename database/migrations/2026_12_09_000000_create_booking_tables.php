<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table): void {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
        });

        Schema::create('rooms', function (Blueprint $table): void {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->unsignedInteger('capacity');
        });

        Schema::create('bookings', function (Blueprint $table): void {
            $table->id();
            $table->unsignedBigInteger('room_id');
            $table->unsignedBigInteger('requester_id');
            $table->string('start_utc');
            $table->string('end_utc');
            $table->string('status')->default('Confirmed');
            $table->string('idempotency_key')->unique();
            $table->foreign('room_id')->references('id')->on('rooms');
            $table->foreign('requester_id')->references('id')->on('users');
            $table->index(['room_id', 'start_utc', 'end_utc']);
        });

        Schema::create('idempotency_requests', function (Blueprint $table): void {
            $table->string('idempotency_key')->primary();
            $table->string('request_hash');
            $table->unsignedBigInteger('booking_id');
            $table->foreign('booking_id')->references('id')->on('bookings');
        });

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
        Schema::dropIfExists('users');
    }
};
