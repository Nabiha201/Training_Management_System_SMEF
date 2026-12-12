import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { createApp } from './app.js';

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
if (existsSync(root('.env'))) process.loadEnvFile(root('.env'));

const env = process.env;
const production = env.NODE_ENV === 'production';
const password = env.ADMIN_PASSWORD || '';
if (production && (password.length < 10 || password === 'Admin@123')) {
  console.error('Refusing to start: set ADMIN_PASSWORD (at least 10 characters, not the demo password).');
  process.exit(1);
}

const dataDir = env.DATA_DIR || root('data');
const db = openDb(join(dataDir, 'training.db'), { demoData: env.DEMO_DATA ? env.DEMO_DATA !== 'false' : !production });
if (production && db.prepare("SELECT 1 FROM applications WHERE tracking_code LIKE 'DEMO%'").get())
  console.warn('WARNING: this database contains sample applicants. See "Hosting" in README.md.');

const port = Number(env.PORT || 3000);
const host = env.HOST || (production ? '0.0.0.0' : '127.0.0.1');
const server = createApp(db, {
  production,
  trustProxy: Number(env.TRUST_PROXY || 0),
  secureCookie: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : production,
}).listen(port, host, () => console.log(`Running on http://localhost:${port}  (admin: /#/admin)`));

for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    server.close(() => { db.close(); process.exit(0); });
    server.closeAllConnections();
  });
