import { describe, expect, it } from 'vitest';
import { bookBlockedReason, canCancel, hasStarted, toLocalInput } from './format';

const now = new Date('2030-01-01T10:00:00Z');
const future = '2030-01-02T10:00:00Z';
const past = '2029-12-31T10:00:00Z';

describe('bookBlockedReason', () => {
  it('allows booking a future event with seats', () => expect(bookBlockedReason({ dateTime: future, seatsAvailable: 3 }, now)).toBeNull());
  it('blocks sold-out events', () => expect(bookBlockedReason({ dateTime: future, seatsAvailable: 0 }, now)).toBe('Sold out'));
  it('blocks started events, even with seats', () => expect(bookBlockedReason({ dateTime: past, seatsAvailable: 3 }, now)).toBe('Already started'));
});

describe('canCancel', () => {
  it('is true for confirmed bookings on future events', () => expect(canCancel({ status: 'confirmed', event: { dateTime: future } }, now)).toBe(true));
  it('is false when already cancelled', () => expect(canCancel({ status: 'cancelled', event: { dateTime: future } }, now)).toBe(false));
  it('is false once the event has started', () => expect(canCancel({ status: 'confirmed', event: { dateTime: past } }, now)).toBe(false));
});

describe('misc', () => {
  it('hasStarted is true at the exact start time', () => expect(hasStarted(now.toISOString(), now)).toBe(true));
  it('toLocalInput returns a datetime-local string', () => expect(toLocalInput(future)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/));
});
