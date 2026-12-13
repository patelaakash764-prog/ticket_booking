import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { Config } from './config';
import { Db } from './db';
import { HttpError } from './errors';
import { authenticate, requireAdmin } from './middleware/auth';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';
import { Clock } from './types';

export interface AppOptions { config: Config; clock?: Clock }

/** Builds the Express app. Dependencies are injected so tests can supply a temp DB and a fake clock. */
export function createApp(db: Db, { config, clock = () => new Date() }: AppOptions) {
  const auth = new AuthService(db, config);
  const events = new EventService(db, clock);
  const bookings = new BookingService(db, clock);
  const protect = authenticate(auth);
  const body = (req: Request) => (req.body ?? {}) as Record<string, unknown>;

  const app = express();
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  // --- Auth ---
  app.post('/api/auth/register', (req, res) => res.status(201).json(auth.register(body(req))));
  app.post('/api/auth/login', (req, res) => res.json(auth.login(body(req))));

  // --- Events (all protected) ---
  app.get('/api/events', protect, (_req, res) => res.json(events.listUpcoming()));
  app.get('/api/events/search', protect, (req, res) => res.json(events.search(req.query as Record<string, string>)));
  app.post('/api/events', protect, requireAdmin, (req, res) => res.status(201).json(events.create(body(req))));
  app.put('/api/events/:id', protect, requireAdmin, (req, res) => res.json(events.update(req.params.id, body(req))));
  app.delete('/api/events/:id', protect, requireAdmin, (req, res) => { events.delete(req.params.id); res.status(204).end(); });
  app.post('/api/events/:id/add-seats', protect, requireAdmin, (req, res) => res.json(events.addSeats(req.params.id, body(req))));

  // --- Bookings (all protected) ---
  app.post('/api/events/:id/book', protect, (req, res) =>
    res.status(201).json(bookings.book(req.user!.id, req.params.id, body(req))));
  app.get('/api/bookings/me', protect, (req, res) => res.json(bookings.listForUser(req.user!.id)));
  app.post('/api/bookings/:id/cancel', protect, (req, res) => res.json(bookings.cancel(req.user!.id, req.params.id)));

  app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
