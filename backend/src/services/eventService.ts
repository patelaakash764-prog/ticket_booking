import { randomUUID } from 'crypto';
import { Db } from '../db';
import { badRequest, conflict, notFound } from '../errors';
import { Clock, EventDto } from '../types';
import { requireDateTime, requireInteger, requirePrice, requireString } from '../validation';

interface EventRow {
  id: string; code: string; name: string; venue: string; category: string;
  date_time: string; price: number; seats_available: number;
}

export const toEventDto = (r: EventRow): EventDto => ({
  id: r.id, code: r.code, name: r.name, venue: r.venue, category: r.category,
  dateTime: r.date_time, price: r.price, seatsAvailable: r.seats_available,
});

export interface SearchFilters {
  q?: string; venue?: string; category?: string;
  from?: string; to?: string; minPrice?: string; maxPrice?: string;
}

/** Event catalogue: CRUD, search and seat management. */
export class EventService {
  constructor(private db: Db, private clock: Clock) {}

  create(body: Record<string, unknown>): EventDto {
    const data = this.parse(body);
    if (new Date(data.dateTime) <= this.clock()) throw badRequest('dateTime must be in the future');
    this.assertCodeFree(data.code);
    const id = randomUUID();
    this.db
      .prepare(`INSERT INTO events (id,code,name,venue,category,date_time,price,seats_available,created_at)
                VALUES (?,?,?,?,?,?,?,?,?)`)
      .run(id, data.code, data.name, data.venue, data.category, data.dateTime, data.price, data.seats, this.clock().toISOString());
    return this.get(id);
  }

  get(id: string): EventDto {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow | undefined;
    if (!row) throw notFound('Event not found');
    return toEventDto(row);
  }

  /** Upcoming events only, soonest first. */
  listUpcoming(): EventDto[] {
    return this.search({});
  }

  search(f: SearchFilters): EventDto[] {
    const where = ['date_time > ?'];
    const args: (string | number)[] = [this.clock().toISOString()];
    const like = (col: string, v?: string) => {
      if (v && v.trim()) { where.push(`${col} LIKE ? ESCAPE '\\'`); args.push(`%${v.trim().replace(/[%_\\]/g, '\\$&')}%`); }
    };
    like('name', f.q);
    like('venue', f.venue);
    if (f.category && f.category.trim()) { where.push('LOWER(category) = ?'); args.push(f.category.trim().toLowerCase()); }
    if (f.from) { where.push('date_time >= ?'); args.push(requireDateTime(f.from, 'from')); }
    if (f.to) {
      // A bare date means "through the end of that day".
      const end = /^\d{4}-\d{2}-\d{2}$/.test(f.to) ? `${f.to}T23:59:59.999Z` : f.to;
      where.push('date_time <= ?'); args.push(requireDateTime(end, 'to'));
    }
    const num = (v: string | undefined, label: string) => {
      if (v === undefined || v === '') return undefined;
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) throw badRequest(`${label} must be a number that is 0 or more`);
      return n;
    };
    const min = num(f.minPrice, 'minPrice');
    const max = num(f.maxPrice, 'maxPrice');
    if (min !== undefined) { where.push('price >= ?'); args.push(min); }
    if (max !== undefined) { where.push('price <= ?'); args.push(max); }
    const rows = this.db
      .prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY date_time ASC`)
      .all(...args) as EventRow[];
    return rows.map(toEventDto);
  }

  update(id: string, body: Record<string, unknown>): EventDto {
    const current = this.get(id);
    const merged = {
      code: current.code, name: current.name, venue: current.venue, category: current.category,
      dateTime: current.dateTime, price: current.price, seatsAvailable: current.seatsAvailable,
      ...body,
    };
    const data = this.parse({ ...merged, seats: body.seatsAvailable ?? body.seats ?? current.seatsAvailable });
    this.assertCodeFree(data.code, id);
    this.db
      .prepare(`UPDATE events SET code=?, name=?, venue=?, category=?, date_time=?, price=?, seats_available=? WHERE id=?`)
      .run(data.code, data.name, data.venue, data.category, data.dateTime, data.price, data.seats, id);
    return this.get(id);
  }

  delete(id: string): void {
    this.get(id);
    const active = this.db
      .prepare(`SELECT COUNT(*) AS n FROM bookings WHERE event_id = ? AND status = 'confirmed'`)
      .get(id) as { n: number };
    if (active.n > 0) throw conflict('Event has confirmed bookings and cannot be deleted');
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM bookings WHERE event_id = ?').run(id); // only cancelled ones remain
      this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    })();
  }

  addSeats(id: string, body: Record<string, unknown>): EventDto {
    const seats = requireInteger(body.seats, 'seats', 1);
    this.get(id);
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, id);
    return this.get(id);
  }

  private parse(body: Record<string, unknown>) {
    return {
      code: requireString(body, 'code', 'code', 40).toUpperCase(),
      name: requireString(body, 'name'),
      venue: requireString(body, 'venue'),
      category: requireString(body, 'category', 'category', 40).toLowerCase(),
      dateTime: requireDateTime(body.dateTime),
      price: requirePrice(body.price),
      seats: requireInteger(body.seats, 'seats', 0),
    };
  }

  private assertCodeFree(code: string, exceptId?: string) {
    const hit = this.db.prepare('SELECT id FROM events WHERE code = ?').get(code) as { id: string } | undefined;
    if (hit && hit.id !== exceptId) throw conflict(`Event code "${code}" is already in use`);
  }
}
