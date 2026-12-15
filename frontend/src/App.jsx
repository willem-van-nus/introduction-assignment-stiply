import { useEffect, useRef, useState } from 'react';

const PEOPLE = ['alex.morgan', 'sam.taylor', 'jordan.lee'];

async function request(path, options) {
  const response = await fetch(`/api${path}`, options);
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.message || body.code || 'The request could not be completed.');
  }

  return body;
}

function localDateTimeValue(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function initialTimes() {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start);
  end.setHours(end.getHours() + 1);
  return {
    startUtc: localDateTimeValue(start),
    endUtc: localDateTimeValue(end),
  };
}

export default function App() {
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [roomFilter, setRoomFilter] = useState('all');
  const [requesterId, setRequesterId] = useState(PEOPLE[0]);
  const [times, setTimes] = useState(initialTimes);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const submission = useRef({ payload: '', idempotencyKey: '' });

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [nextRooms, nextBookings] = await Promise.all([
        request('/rooms'),
        request('/bookings'),
      ]);
      setRooms(nextRooms);
      setBookings(nextBookings);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function createBooking(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const values = {
      roomId: formData.get('roomId'),
      requesterId,
      startUtc: new Date(times.startUtc).toISOString(),
      endUtc: new Date(times.endUtc).toISOString(),
    };
    const payload = JSON.stringify(values);
    if (submission.current.payload !== payload) {
      submission.current = { payload, idempotencyKey: crypto.randomUUID() };
    }

    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const booking = await request('/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': submission.current.idempotencyKey,
        },
        body: payload,
      });
      setNotice(`Booking confirmed for ${booking.roomSlug}.`);
      await loadData();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  const visibleBookings = roomFilter === 'all'
    ? bookings
    : bookings.filter((booking) => booking.roomSlug === roomFilter);

  return (
    <main className="page-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">MEETING ROOMS</p>
          <h1>Room bookings</h1>
          <p className="intro">Find a room and reserve a time that works.</p>
        </div>
        <button className="refresh-button" type="button" onClick={loadData} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {error && <p className="message error" role="alert">{error}</p>}
      {notice && <p className="message success" role="status">{notice}</p>}

      <section className="rooms-section" aria-labelledby="rooms-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR SPACE</p>
            <h2 id="rooms-heading">Meeting rooms</h2>
          </div>
          <span className="section-count">{rooms.length} rooms</span>
        </div>
        {loading && rooms.length === 0 ? (
          <p className="empty-state">Loading rooms…</p>
        ) : (
          <div className="room-grid">
            {rooms.map((room, index) => (
              <article className="room-card" key={room.id}>
                <span className={`room-mark room-mark-${index % 3}`} aria-hidden="true">
                  {room.name.slice(-1)}
                </span>
                <div>
                  <h3>{room.name}</h3>
                  <p>Seats up to {room.capacity}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="content-grid">
        <section className="panel booking-panel" aria-labelledby="booking-heading">
          <p className="eyebrow">NEW RESERVATION</p>
          <h2 id="booking-heading">Book a room</h2>
          <form onSubmit={createBooking}>
            <label>
              Room
              <select name="roomId" required defaultValue="">
                <option value="" disabled>Select a room</option>
                {rooms.map((room) => (
                  <option value={room.slug} key={room.id}>{room.name}</option>
                ))}
              </select>
            </label>
            <label>
              Booking for
              <select value={requesterId} onChange={(event) => setRequesterId(event.target.value)}>
                {PEOPLE.map((person) => (
                  <option value={person} key={person}>{person}</option>
                ))}
              </select>
            </label>
            <div className="time-fields">
              <label>
                Starts
                <input
                  type="datetime-local"
                  required
                  value={times.startUtc}
                  onChange={(event) => setTimes({ ...times, startUtc: event.target.value })}
                />
              </label>
              <label>
                Ends
                <input
                  type="datetime-local"
                  required
                  value={times.endUtc}
                  onChange={(event) => setTimes({ ...times, endUtc: event.target.value })}
                />
              </label>
            </div>
            <p className="form-hint">Times are entered in your local timezone.</p>
            <button className="submit-button" type="submit" disabled={submitting || rooms.length === 0}>
              {submitting ? 'Booking…' : 'Confirm booking'}
            </button>
          </form>
        </section>

        <section className="panel schedule-panel" aria-labelledby="schedule-heading">
          <div className="schedule-heading">
            <div>
              <p className="eyebrow">SCHEDULE</p>
              <h2 id="schedule-heading">Bookings</h2>
            </div>
            <label className="filter-label">
              <span className="visually-hidden">Filter by room</span>
              <select value={roomFilter} onChange={(event) => setRoomFilter(event.target.value)}>
                <option value="all">All rooms</option>
                {rooms.map((room) => (
                  <option value={room.slug} key={room.id}>{room.name}</option>
                ))}
              </select>
            </label>
          </div>
          {loading && bookings.length === 0 ? (
            <p className="empty-state">Loading bookings…</p>
          ) : visibleBookings.length === 0 ? (
            <p className="empty-state">No bookings to show.</p>
          ) : (
            <div className="booking-list">
              {visibleBookings.map((booking) => (
                <article className="booking-item" key={booking.id}>
                  <div className="booking-time">
                    <span>{formatTime(booking.startUtc)}</span>
                    <span className="booking-end">to {formatTime(booking.endUtc)}</span>
                  </div>
                  <div className="booking-details">
                    <strong>{booking.roomSlug}</strong>
                    <span>{booking.requesterSlug}</span>
                  </div>
                  <span className="status-pill">{booking.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
      <footer>Room schedules update when you refresh or make a booking.</footer>
    </main>
  );
}
