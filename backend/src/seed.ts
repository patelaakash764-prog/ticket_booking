import { loadConfig } from './config';
import { createDb, Db } from './db';
import { AuthService } from './services/authService';
import { EventService } from './services/eventService';
import { Config } from './config';

/** Creates the admin from env vars (if missing). Optionally adds demo events. */
export function seed(db: Db, config: Config, withDemoEvents = true) {
  const auth = new AuthService(db, config);
  const exists = db.prepare('SELECT 1 FROM users WHERE email = ?').get(config.adminEmail.toLowerCase());
  if (!exists) {
    auth.register({ name: config.adminName, email: config.adminEmail, password: config.adminPassword }, 'admin');
    if (process.env.NODE_ENV !== 'test') console.log(`Admin created: ${config.adminEmail}`);
  }
  if (withDemoEvents && !db.prepare('SELECT 1 FROM events LIMIT 1').get()) {
    const events = new EventService(db, () => new Date());
    const day = 86_400_000;
    const at = (d: number, h: number) => new Date(Date.now() + d * day + h * 3_600_000).toISOString();
    const demo = [
      ['CON-001', 'Monsoon Sessions Live', 'Jehan Numa Palace Lawns, Bhopal', 'concert', at(9, 3), 1200, 300],
      ['CNF-002', 'DevSummit Central India', 'Bhopal Convention Centre', 'conference', at(21, 0), 2500, 150],
      ['SPT-003', 'City Cup Football Final', 'Tatya Tope Stadium', 'sports', at(14, 2), 450, 800],
      ['THR-004', 'The Last Letter (play)', 'Bharat Bhavan, Bhopal', 'theatre', at(5, 1), 600, 120],
      ['CON-005', 'Indie Rooftop Night', 'Upper Lake Amphitheatre', 'concert', at(30, 4), 900, 5],
    ] as const;
    demo.forEach(([code, name, venue, category, dateTime, price, seats]) =>
      events.create({ code, name, venue, category, dateTime, price, seats }));
    console.log(`Added ${demo.length} demo events`);
  }
}

if (require.main === module) {
  const config = loadConfig();
  seed(createDb(config.databasePath), config);
}
