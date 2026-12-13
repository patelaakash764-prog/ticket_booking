import { setup } from './helpers';

describe('auth', () => {
  const ctx = setup();
  afterAll(ctx.close);

  it('registers a user without exposing the password hash', async () => {
    const res = await ctx.api.post('/api/auth/register').send({ name: 'Asha', email: 'Asha@Mail.com', password: 'password123' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Asha', email: 'asha@mail.com', role: 'user' });
    expect(res.body.password_hash).toBeUndefined();
  });

  it('rejects duplicate emails (case-insensitive)', async () => {
    await ctx.api.post('/api/auth/register').send({ name: 'A', email: 'dup@mail.com', password: 'password123' });
    const res = await ctx.api.post('/api/auth/register').send({ name: 'B', email: 'DUP@mail.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  it.each([
    [{ email: 'a@b.com', password: 'password123' }, 'name'],
    [{ name: 'A', email: 'nope', password: 'password123' }, 'email'],
    [{ name: 'A', email: 'a@b.com', password: 'short' }, 'password'],
  ])('rejects invalid registration %#', async (payload, field) => {
    const res = await ctx.api.post('/api/auth/register').send(payload);
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(field);
  });

  it('never lets a client choose the admin role', async () => {
    const res = await ctx.api.post('/api/auth/register').send({ name: 'Eve', email: 'eve@mail.com', password: 'password123', role: 'admin' });
    expect(res.body.role).toBe('user');
  });

  it('logs in and returns a token + user', async () => {
    await ctx.api.post('/api/auth/register').send({ name: 'Log', email: 'log@mail.com', password: 'password123' });
    const res = await ctx.api.post('/api/auth/login').send({ email: 'log@mail.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('log@mail.com');
  });

  it('rejects wrong password and unknown email with the same message', async () => {
    const a = await ctx.api.post('/api/auth/login').send({ email: 'log@mail.com', password: 'wrong-password' });
    const b = await ctx.api.post('/api/auth/login').send({ email: 'ghost@mail.com', password: 'whatever123' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error).toBe(b.body.error);
  });

  it('protects endpoints: missing and garbage tokens get 401', async () => {
    expect((await ctx.api.get('/api/events')).status).toBe(401);
    expect((await ctx.api.get('/api/events').set('Authorization', 'Bearer nonsense')).status).toBe(401);
  });

  it('returns 400 for malformed JSON and 404 for unknown routes', async () => {
    const bad = await ctx.api.post('/api/auth/login').set('Content-Type', 'application/json').send('{oops');
    expect(bad.status).toBe(400);
    expect((await ctx.api.get('/api/nope')).status).toBe(404);
    expect((await ctx.api.get('/api/health')).body.status).toBe('ok');
  });
});
