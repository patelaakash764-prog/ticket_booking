import { badRequest } from './errors';

type Body = Record<string, unknown>;

export function requireString(body: Body, field: string, label = field, max = 200): string {
  const v = body[field];
  if (typeof v !== 'string' || v.trim() === '') throw badRequest(`${label} is required`);
  if (v.trim().length > max) throw badRequest(`${label} must be at most ${max} characters`);
  return v.trim();
}

export function requireInteger(value: unknown, label: string, min: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw badRequest(`${label} must be a whole number`);
  if (value < min) throw badRequest(`${label} must be at least ${min}`);
  return value;
}

export function requirePrice(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw badRequest('price must be a number that is 0 or more');
  }
  return Math.round(value * 100) / 100;
}

/** Parses a date-time string and returns it normalised to ISO-8601 UTC. */
export function requireDateTime(value: unknown, label = 'dateTime'): string {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw badRequest(`${label} must be a valid date and time`);
  }
  return new Date(value).toISOString();
}

export function isEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export const money = (n: number) => Math.round(n * 100) / 100;
