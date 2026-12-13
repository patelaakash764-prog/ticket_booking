import { bearer, hoursFromT0, setup } from './helpers';

describe('bookings', () => {
  const ctx = setup();
  let admin: string;
  let alice: string;
  let bob: string;
  beforeAll(async () => {
    admin = await ctx.adminToken();
    alice = await ctx.userToken('alice@test.io');
    bob = await ctx.userToken('bob@test.io');
  });
  afterAll(ctx.close);

  const book = (token: string, id: string, tickets: unknown) =>
    ctx.api.post(`/api/events/${id}/book`).set(bearer(token)).send({ tickets });
  const seatsLeft = async (id: string) =>
    (await ctx.api.get('/api/events').set(bearer(admin))).body.find((e: any) => e.id === id).seatsAvailable;

  it('books tickets, stores a full record and decreases seats', async () => {
    const ev = await ctx.createEvent(admin, { code: 'B-1', price: 99.99, seats: 10 });
    const res = await book(alice, ev.id, 3);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventId: ev.id, tickets: 3, totalPrice: 299.97, status: 'confirmed', bookedAt: hoursFromT0(0),
    });
    expect(await seatsLeft(ev.id)).toBe(7);
  });

  it('locks in the price at booking time', async () => {
    const ev = await ctx.createEvent(admin, { code: 'B-2', price: 50 });
    const { body } = await book(alice, ev.id, 2);
    await ctx.api.put(`/api/events/${ev.id}`).set(bearer(admin)).send({ price: 500 });
    const mine = (await ctx.api.get('/api/bookings/me').set(bearer(alice))).body.find((b: any) => b.id === body.id);
    expect(mine.totalPrice).toBe(100);
  });

  it.each([[0], [-2], [1.5], ['2'], [null], [undefined]])('rejects tickets=%p and leaves seats unchanged', async (bad) => {
    const ev = await ctx.createEvent(admin, { code: `BAD-${String(bad)}`, seats: 5 });
    const res = await book(alice, ev.id, bad);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('tickets');
    expect(await seatsLeft(ev.id)).toBe(5);
  });

  it('rejects booking more than the seats available; allows booking exactly all', async () => {
    const ev = await ctx.createEvent(admin, { code: 'B-3', seats: 4 });
    const over = await book(alice, ev.id, 5);
    expect(over.status).toBe(400);
    expect(over.body.error).toMatch(/4 seat/);
    expect(await seatsLeft(ev.id)).toBe(4);
    expect((await book(alice, ev.id, 4)).status).toBe(201);
    expect(await seatsLeft(ev.id)).toBe(0);
    expect((await book(bob, ev.id, 1)).status).toBe(400); // sold out
  });

  it('404s for an unknown event', async () => {
    expect((await book(alice, 'nope', 1)).status).toBe(404);
  });

  it('rejects booking an event that has already started', async () => {
    const ev = await ctx.createEvent(admin, { code: 'B-4', dateTime: hoursFromT0(5) });
    ctx.clock.now = new Date(hoursFromT0(6));
    const res = await book(alice, ev.id, 1);
    ctx.clock.now = new Date(hoursFromT0(0));
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already started/);
  });

  it('lists only the logged-in user\'s bookings, newest first, with event info', async () => {
    const ev = await ctx.createEvent(admin, { code: 'B-5' });
    ctx.clock.now = new Date(hoursFromT0(1));
    const first = (await book(bob, ev.id, 1)).body;
    ctx.clock.now = new Date(hoursFromT0(2));
    const second = (await book(bob, ev.id, 2)).body;
    ctx.clock.now = new Date(hoursFromT0(0));
    const res = await ctx.api.get('/api/bookings/me').set(bearer(bob));
    const ids = res.body.map((b: any) => b.id);
    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));
    expect(res.body.every((b: any) => b.userId === res.body[0].userId)).toBe(true);
    expect(res.body[0].event).toMatchObject({ name: 'Rock Night', code: 'B-5' });
    const aliceIds = (await ctx.api.get('/api/bookings/me').set(bearer(alice))).body.map((b: any) => b.id);
    expect(aliceIds).not.toContain(first.id);
  });

  describe('cancellation', () => {
    it('cancels, marks status and returns tickets to the seats', async () => {
      const ev = await ctx.createEvent(admin, { code: 'C-1', seats: 10 });
      const b = (await book(alice, ev.id, 4)).body;
      expect(await seatsLeft(ev.id)).toBe(6);
      const res = await ctx.api.post(`/api/bookings/${b.id}/cancel`).set(bearer(alice));
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('cancelled');
      expect(res.body.cancelledAt).toBe(hoursFromT0(0));
      expect(await seatsLeft(ev.id)).toBe(10);
    });

    it('only the booking owner can cancel (403) and nothing changes', async () => {
      const ev = await ctx.createEvent(admin, { code: 'C-2', seats: 10 });
      const b = (await book(alice, ev.id, 2)).body;
      expect((await ctx.api.post(`/api/bookings/${b.id}/cancel`).set(bearer(bob))).status).toBe(403);
      expect((await ctx.api.post(`/api/bookings/${b.id}/cancel`).set(bearer(admin))).status).toBe(403);
      expect(await seatsLeft(ev.id)).toBe(8);
    });

    it('cannot be cancelled twice, and seats are not returned twice', async () => {
      const ev = await ctx.createEvent(admin, { code: 'C-3', seats: 10 });
      const b = (await book(alice, ev.id, 2)).body;
      await ctx.api.post(`/api/bookings/${b.id}/cancel`).set(bearer(alice));
      const again = await ctx.api.post(`/api/bookings/${b.id}/cancel`).set(bearer(alice));
      expect(again.status).toBe(409);
      expect(await seatsLeft(ev.id)).toBe(10);
    });

    it('cannot be cancelled once the event has started', async () => {
      const ev = await ctx.createEvent(admin, { code: 'C-4', dateTime: hoursFromT0(5), seats: 10 });
      const b = (await book(alice, ev.id, 1)).body;
      ctx.clock.now = new Date(hoursFromT0(5));
      const res = await ctx.api.post(`/api/bookings/${b.id}/cancel`).set(bearer(alice));
      ctx.clock.now = new Date(hoursFromT0(0));
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/already started/);
    });

    it('404s for an unknown booking', async () => {
      expect((await ctx.api.post('/api/bookings/nope/cancel').set(bearer(alice))).status).toBe(404);
    });
  });
});
