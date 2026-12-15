# Exercise: Meeting Room Booking Service

Design and build a service that lets people in an organization book meetings in a shared set of meeting rooms. Rooms differ in capacity and equipment, people have conflicting schedules, and plans change constantly. The exercise should explore the following requirements and design questions:

## Rooms and resources

The organization has exactly three meeting rooms: **Room A**, **Room B**, and **Room C**.

- Rooms are never taken out of service; there is no maintenance state.
- A room can be reserved by an individual person or by a team. How is a reservation modeled, and how does it interact with regular bookings by others (blocked, or allowed outside the reserved slot)?
- Users can search for rooms by name and by time slot (which rooms are free from X to Y).

## Booking lifecycle

- What states does a booking go through (requested, confirmed, cancelled, completed, no-show) and which transitions are legal?
- How are conflicts prevented: what counts as overlapping, and are back-to-back bookings allowed (buffer time between meetings)?
- Can a booking be edited, moved to another room, or shortened after it was confirmed?
- How are recurring meetings (daily, weekly, exceptions to a single occurrence) handled?

## Concurrency and reliability

- What happens when two people book the same room and slot at the same moment? How is double booking prevented at the database level?
- How does the API make duplicate calls safe (idempotency keys) when a client retries a booking request?
- How are no-shows handled: auto-release of the room if nobody checks in within N minutes?
- How are reminders and notifications (email, calendar invites) delivered asynchronously, and what happens on failure: retries, backoff, maximum attempts?
- What happens if a background job runs twice or the scheduler is down?
- How can clients follow changes: polling, webhooks, server-sent events?

## Asynchronous behavior (required)

- Separate accepting a booking request from its side effects (confirmation emails, calendar invites, reminders) using a queue, outbox, or background worker; the API must respond without waiting for them.
- Schedule jobs for reminders, approval timeouts, and no-show release; they must be safe if the scheduler is down, restarts, or fires twice.
- Retry failed notifications with backoff and a maximum attempt count; move permanently failed jobs to a dead-letter state that is visible and replayable.
- Deliver outgoing webhooks at-least-once with signed payloads, retries, and replay.
- Push live updates to the frontend (server-sent events or WebSockets, with polling as fallback) so a room booked by someone else appears immediately and a pending request shows its status change without a refresh.
- The frontend must handle in-flight and failed states gracefully: optimistic updates with rollback, "pending" indicators, conflict messages when a slot was just taken, and safe retries.

## Architecture (required)

- Provide a separate backend (HTTP API plus background worker) and frontend (PWA); they communicate only through the documented API and event stream.
- Document the API contract (e.g. OpenAPI) and how the frontend and backend are run locally together.

## Time and calendars

- How are times stored and displayed across time zones, offices in different regions, and daylight saving transitions?
- How could the service integrate with external calendars (iCal export, Google/Outlook sync)?

## Permissions and auditability

- Who may book, edit, cancel, approve, and view bookings (employees, team admins, office managers)?
- Should booking details be private (e.g. show only "Busy") to people who are not attendees?
- Are there booking policies per user or team (maximum duration, how far in advance, quotas)?
- How does the system keep an audit trail of who booked, changed, or cancelled what, and when?

## Application and persistence

- Build a user-friendly frontend, preferably as a Progressive Web App (PWA): a calendar/day view of all rooms with live availability, a quick-book flow, and a mobile-friendly "my bookings" view.
- Persist rooms, users, bookings, recurrence rules, notifications, and audit events in a database.

## Preferred technology

Use PHP, Laravel, and PHPUnit. You may choose a different language or stack if you prefer.

## Deliverables

- A working implementation that addresses the topics above.
- Tests for the behavior you implement, including asynchronous cases (retries, dead-lettering, duplicate job runs) and edge cases (overlaps, double-booking races, duplicate requests, no-show release, daylight saving changes) using a controllable clock and fake notification channels.
- A brief explanation of your design decisions and assumptions.
