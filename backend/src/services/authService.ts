import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { Config } from '../config';
import { Db } from '../db';
import { badRequest, conflict, unauthorized } from '../errors';
import { PublicUser, Role } from '../types';
import { isEmail, requireString } from '../validation';

interface UserRow { id: string; name: string; email: string; password_hash: string; role: Role }

const toPublic = (r: UserRow): PublicUser => ({ id: r.id, name: r.name, email: r.email, role: r.role });

/** Registration, login and JWT handling. */
export class AuthService {
  constructor(private db: Db, private config: Config) {}

  register(body: Record<string, unknown>, role: Role = 'user'): PublicUser {
    const name = requireString(body, 'name', 'name', 100);
    const email = requireString(body, 'email', 'email').toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    if (!isEmail(email)) throw badRequest('email is not valid');
    if (password.length < 8) throw badRequest('password must be at least 8 characters');
    if (this.db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      throw conflict('An account with this email already exists');
    }
    const row: UserRow = {
      id: randomUUID(), name, email, role,
      password_hash: bcrypt.hashSync(password, this.config.bcryptRounds),
    };
    this.db
      .prepare('INSERT INTO users (id,name,email,password_hash,role,created_at) VALUES (?,?,?,?,?,?)')
      .run(row.id, row.name, row.email, row.password_hash, row.role, new Date().toISOString());
    return toPublic(row);
  }

  login(body: Record<string, unknown>): { token: string; user: PublicUser } {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
    // Same message for unknown email and wrong password so accounts cannot be probed.
    if (!row || !bcrypt.compareSync(password, row.password_hash)) throw unauthorized('Invalid email or password');
    return { token: this.signToken(row), user: toPublic(row) };
  }

  signToken(user: Pick<UserRow, 'id' | 'role'>): string {
    return jwt.sign({ sub: user.id, role: user.role }, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
  }

  /** Verifies a token and re-reads the user so role changes / deletions take effect immediately. */
  authenticate(token: string): PublicUser {
    try {
      const payload = jwt.verify(token, this.config.jwtSecret) as jwt.JwtPayload;
      const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub) as UserRow | undefined;
      if (!row) throw new Error('unknown user');
      return toPublic(row);
    } catch {
      throw unauthorized('Invalid or expired token');
    }
  }
}
