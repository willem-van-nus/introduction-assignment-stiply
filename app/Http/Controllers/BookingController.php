<?php

namespace App\Http\Controllers;

use App\Services\BookingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BookingController
{
    public function __construct(private readonly BookingService $bookings) {}

    public function health(): JsonResponse
    {
        return response()->json(['status' => 'ok']);
    }

    public function rooms(): JsonResponse
    {
        return response()->json($this->bookings->rooms());
    }

    public function index(Request $request): JsonResponse
    {
        $roomId = $request->query('roomId');

        return response()->json($this->bookings->list(
            is_string($roomId) ? $roomId : null,
        ));
    }

    public function store(Request $request): JsonResponse
    {
        $idempotencyKey = $request->header('Idempotency-Key');
        if (!$idempotencyKey) {
            return response()->json([
                'code' => 'MISSING_IDEMPOTENCY_KEY',
                'message' => 'Idempotency-Key header is required',
            ], 400);
        }

        $result = $this->bookings->create([
            'roomId' => $request->input('roomId'),
            'requesterId' => $request->input('requesterId'),
            'startUtc' => $request->input('startUtc'),
            'endUtc' => $request->input('endUtc'),
            'idempotencyKey' => $idempotencyKey,
        ]);

        return response()->json(
            $result['body'],
            $result['status'],
        );
    }
}
