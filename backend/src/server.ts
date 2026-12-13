import { createApp } from './app';
import { loadConfig } from './config';
import { createDb } from './db';
import { seed } from './seed';

const config = loadConfig();
if (config.jwtSecret.length < 16) {
  console.error('JWT_SECRET is missing or too short (min 16 chars). Copy .env.example to .env and set it.');
  process.exit(1);
}
const db = createDb(config.databasePath);
seed(db, config, false); // ensure the admin account exists
createApp(db, { config }).listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
