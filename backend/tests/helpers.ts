import { randomUUID } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { createApp } from '../src/app';
import { Config, loadConfig } from '../src/config';
import { createDb } from '../src/db';
import { seed } from '../src/seed';

export const T0 = new Date('2030-01-01T00:00:00.000Z');
export const hoursFromT0 = (h: number) => new Date(T0.getTime() + h * 3_600_000).toISOString();

/** A fresh file-backed DB, app and controllable clock for each test file. */
export function setup() {
  const file = path.join(os.tmpdir(), `tickets-test-${randomUUID()}.db`);
  const config: Config = loadConfig({
    JWT_SECRET: 'test-secret-test-secret', BCRYPT_ROUNDS: '4', DATABASE_PATH: file,
    ADMIN_EMAIL: 'admin@test.io', ADMIN_PASSWORD: 'Admin@12345',
  } as NodeJS.ProcessEnv);
  const db = createDb(file);
  seed(db, config, false);
  const clock = { now: new Date(T0) };
  const app = createApp(db, { config, clock: () => clock.now });
  const api = request(app);

  const login = async (email: string, password: string) =>
    (await api.post('/api/auth/login').send({ email, password })).body.token as string;
  const adminToken = () => login('admin@test.io', 'Admin@12345');
  const userToken = async (email = 'user@test.io') => {
    await api.post('/api/auth/register').send({ name: 'Test User', email, password: 'password123' });
    return login(email, 'password123');
  };
  const eventBody = (over: Record<string, unknown> = {}) => ({
    code: 'EVT-1', name: 'Rock Night', venue: 'Main Arena', category: 'concert',
    dateTime: hoursFromT0(48), price: 100, seats: 10, ...over,
  });
  const createEvent = async (token: string, over: Record<string, unknown> = {}) =>
    (await api.post('/api/events').set('Authorization', `Bearer ${token}`).send(eventBody(over))).body;
  const close = () => { db.close(); for (const s of ['', '-wal', '-shm']) fs.rmSync(file + s, { force: true }); };

  return { api, db, clock, adminToken, userToken, eventBody, createEvent, close };
}

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
