import { bearer, hoursFromT0, setup } from './helpers';

describe('events', () => {
  const ctx = setup();
  let admin: string;
  let user: string;
  beforeAll(async () => { admin = await ctx.adminToken(); user = await ctx.userToken(); });
  afterAll(ctx.close);

  it('lets an admin create an event (code upper-cased, id assigned)', async () => {
    const res = await ctx.api.post('/api/events').set(bearer(admin)).send(ctx.eventBody({ code: 'abc-1' }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ code: 'ABC-1', name: 'Rock Night', seatsAvailable: 10, price: 100 });
    expect(res.body.id).toEqual(expect.any(String));
  });

  it('forbids normal users from create / update / delete / add-seats', async () => {
    const ev = await ctx.createEvent(admin, { code: 'PERM-1' });
    const h = bearer(user);
    expect((await ctx.api.post('/api/events').set(h).send(ctx.eventBody({ code: 'X' }))).status).toBe(403);
    expect((await ctx.api.put(`/api/events/${ev.id}`).set(h).send({ name: 'Hacked' })).status).toBe(403);
    expect((await ctx.api.delete(`/api/events/${ev.id}`).set(h)).status).toBe(403);
    expect((await ctx.api.post(`/api/events/${ev.id}/add-seats`).set(h).send({ seats: 5 })).status).toBe(403);
  });

  it('rejects a duplicate event code on create (case-insensitive) with a clear error', async () => {
    await ctx.createEvent(admin, { code: 'DUP-1' });
    const res = await ctx.api.post('/api/events').set(bearer(admin)).send(ctx.eventBody({ code: 'dup-1' }));
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already in use/);
  });

  it.each([
    [{ name: '' }, 'name'],
    [{ price: -5 }, 'price'],
    [{ seats: 1.5 }, 'seats'],
    [{ dateTime: 'not-a-date' }, 'dateTime'],
    [{ dateTime: hoursFromT0(-5) }, 'future'],
  ])('rejects invalid event %#', async (over, word) => {
    const res = await ctx.api.post('/api/events').set(bearer(admin)).send(ctx.eventBody({ code: 'BAD', ...over }));
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(word);
  });

  it('lists only upcoming events, soonest first', async () => {
    const c = setup();
    const a = await c.adminToken();
    await c.createEvent(a, { code: 'LATE', dateTime: hoursFromT0(100) });
    await c.createEvent(a, { code: 'SOON', dateTime: hoursFromT0(10) });
    c.clock.now = new Date(hoursFromT0(50)); // SOON is now in the past
    let res = await c.api.get('/api/events').set(bearer(a));
    expect(res.body.map((e: any) => e.code)).toEqual(['LATE']);
    c.clock.now = new Date(hoursFromT0(0));
    res = await c.api.get('/api/events').set(bearer(a));
    expect(res.body.map((e: any) => e.code)).toEqual(['SOON', 'LATE']);
    c.close();
  });

  describe('search', () => {
    const c = setup();
    let a: string;
    beforeAll(async () => {
      a = await c.adminToken();
      await c.createEvent(a, { code: 'S1', name: 'Jazz Evening', venue: 'Blue Hall', category: 'concert', price: 500, dateTime: hoursFromT0(24) });
      await c.createEvent(a, { code: 'S2', name: 'Tech Summit', venue: 'Expo Centre', category: 'conference', price: 2000, dateTime: hoursFromT0(24 * 10) });
      await c.createEvent(a, { code: 'S3', name: 'Derby Day', venue: 'Blue Stadium', category: 'sports', price: 100, dateTime: hoursFromT0(24 * 20) });
    });
    afterAll(c.close);
    const find = async (qs: string) => (await c.api.get(`/api/events/search?${qs}`).set(bearer(a))).body.map((e: any) => e.code);

    it('by name (partial, case-insensitive)', async () => expect(await find('q=jazz')).toEqual(['S1']));
    it('by venue', async () => expect(await find('venue=blue')).toEqual(['S1', 'S3']));
    it('by category', async () => expect(await find('category=Conference')).toEqual(['S2']));
    it('by price range', async () => expect(await find('minPrice=200&maxPrice=1000')).toEqual(['S1']));
    it('by date range (bare "to" date includes that whole day)', async () => {
      expect(await find('from=2030-01-05&to=2030-01-11')).toEqual(['S2']);
      expect(await find('to=2030-01-02')).toEqual(['S1']);
    });
    it('combines filters', async () => expect(await find('venue=blue&maxPrice=200')).toEqual(['S3']));
    it('treats % in the query literally', async () => expect(await find('q=%25')).toEqual([]));
    it('rejects bad numbers and dates', async () => {
      expect((await c.api.get('/api/events/search?minPrice=abc').set(bearer(a))).status).toBe(400);
      expect((await c.api.get('/api/events/search?from=zzz').set(bearer(a))).status).toBe(400);
    });
  });

  it('updates an event, allows keeping its own code, rejects another event\'s code', async () => {
    const e1 = await ctx.createEvent(admin, { code: 'U-1' });
    await ctx.createEvent(admin, { code: 'U-2' });
    const ok = await ctx.api.put(`/api/events/${e1.id}`).set(bearer(admin)).send({ code: 'U-1', name: 'Renamed', price: 150 });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ name: 'Renamed', price: 150, seatsAvailable: 10 });
    const clash = await ctx.api.put(`/api/events/${e1.id}`).set(bearer(admin)).send({ code: 'u-2' });
    expect(clash.status).toBe(409);
    expect((await ctx.api.put('/api/events/missing').set(bearer(admin)).send({ name: 'x' })).status).toBe(404);
  });

  it('deletes an event; 404 afterwards', async () => {
    const e = await ctx.createEvent(admin, { code: 'DEL-1' });
    expect((await ctx.api.delete(`/api/events/${e.id}`).set(bearer(admin))).status).toBe(204);
    expect((await ctx.api.delete(`/api/events/${e.id}`).set(bearer(admin))).status).toBe(404);
  });

  it('refuses to delete an event that has confirmed bookings', async () => {
    const e = await ctx.createEvent(admin, { code: 'DEL-2' });
    await ctx.api.post(`/api/events/${e.id}/book`).set(bearer(user)).send({ tickets: 1 });
    const res = await ctx.api.delete(`/api/events/${e.id}`).set(bearer(admin));
    expect(res.status).toBe(409);
  });

  it('adds seats (admin) and validates the amount', async () => {
    const e = await ctx.createEvent(admin, { code: 'SEAT-1', seats: 5 });
    const ok = await ctx.api.post(`/api/events/${e.id}/add-seats`).set(bearer(admin)).send({ seats: 50 });
    expect(ok.body.seatsAvailable).toBe(55);
    for (const bad of [0, -3, 2.5, '10']) {
      expect((await ctx.api.post(`/api/events/${e.id}/add-seats`).set(bearer(admin)).send({ seats: bad })).status).toBe(400);
    }
  });
});
