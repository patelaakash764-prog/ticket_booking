import 'dotenv/config';

/** All runtime configuration, read from environment variables (see .env.example). */
export interface Config {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  databasePath: string;
  bcryptRounds: number;
  corsOrigins: string[];
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: Number(env.PORT ?? 4000),
    jwtSecret: env.JWT_SECRET ?? '',
    jwtExpiresIn: env.JWT_EXPIRES_IN ?? '1d',
    databasePath: env.DATABASE_PATH ?? './data/tickets.db',
    bcryptRounds: Number(env.BCRYPT_ROUNDS ?? 10),
    corsOrigins: (env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
    adminName: env.ADMIN_NAME ?? 'Site Admin',
    adminEmail: env.ADMIN_EMAIL ?? 'admin@example.com',
    adminPassword: env.ADMIN_PASSWORD ?? 'Admin@12345',
  };
}
