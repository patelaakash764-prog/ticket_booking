import { randomUUID } from 'crypto';
import { Db } from '../db';
import { badRequest, conflict, forbidden, notFound } from '../errors';
import { BookingDto, BookingStatus, Clock } from '../types';
import { money, requireInteger } from '../validation';

interface BookingRow {
  id: string; user_id: string; event_id: string; tickets: number; total_price: number;
  booked_at: string; status: BookingStatus; cancelled_at: string | null;
  event_name: string; event_venue: string; event_date_time: string; event_code: string;
}

const SELECT = `SELECT b.*, e.name AS event_name, e.venue AS event_venue,
                       e.date_time AS event_date_time, e.code AS event_code
                FROM bookings b JOIN events e ON e.id = b.event_id`;

const toDto = (r: BookingRow): BookingDto => ({
  id: r.id, userId: r.user_id, eventId: r.event_id, tickets: r.tickets, totalPrice: r.total_price,
  bookedAt: r.booked_at, status: r.status, cancelledAt: r.cancelled_at,
  event: { name: r.event_name, venue: r.event_venue, dateTime: r.event_date_time, code: r.event_code },
});

/** Booking and cancellation. Every seat change runs inside a transaction. */
export class BookingService {
  constructor(private db: Db, private clock: Clock) {}

  book(userId: string, eventId: string, body: Record<string, unknown>): BookingDto {
    const id = randomUUID();
    this.db.transaction(() => {
      const ev = this.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as
        | { price: number; seats_available: number; date_time: string } | undefined;
      if (!ev) throw notFound('Event not found');
      const tickets = requireInteger(body.tickets, 'tickets', 1);
      if (new Date(ev.date_time) <= this.clock()) throw badRequest('This event has already started');
      if (tickets > ev.seats_available) {
        throw badRequest(`Only ${ev.seats_available} seat(s) available, you asked for ${tickets}`);
      }
      this.db.prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ?').run(tickets, eventId);
      this.db
        .prepare(`INSERT INTO bookings (id,user_id,event_id,tickets,total_price,booked_at,status)
                  VALUES (?,?,?,?,?,?, 'confirmed')`)
        .run(id, userId, eventId, tickets, money(ev.price * tickets), this.clock().toISOString());
    })();
    return this.get(id);
  }

  listForUser(userId: string): BookingDto[] {
    const rows = this.db
      .prepare(`${SELECT} WHERE b.user_id = ? ORDER BY b.booked_at DESC`)
      .all(userId) as BookingRow[];
    return rows.map(toDto);
  }

  cancel(userId: string, bookingId: string): BookingDto {
    this.db.transaction(() => {
      const b = this.db.prepare(`${SELECT} WHERE b.id = ?`).get(bookingId) as BookingRow | undefined;
      if (!b) throw notFound('Booking not found');
      if (b.user_id !== userId) throw forbidden('Only the user who made a booking can cancel it');
      if (b.status === 'cancelled') throw conflict('Booking is already cancelled');
      if (new Date(b.event_date_time) <= this.clock()) throw badRequest('The event has already started');
      this.db.prepare(`UPDATE bookings SET status='cancelled', cancelled_at=? WHERE id=?`).run(this.clock().toISOString(), bookingId);
      this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(b.tickets, b.event_id);
    })();
    return this.get(bookingId);
  }

  private get(id: string): BookingDto {
    return toDto(this.db.prepare(`${SELECT} WHERE b.id = ?`).get(id) as BookingRow);
  }
}
