// Safe copy of the database, even while the site is running: npm run backup
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
if (existsSync(root('.env'))) process.loadEnvFile(root('.env'));
const dir = process.env.DATA_DIR || root('data');
const source = join(dir, 'training.db');
if (!existsSync(source)) { console.error('No database found at', source); process.exit(1); }
mkdirSync(join(dir, 'backups'), { recursive: true });
const target = join(dir, 'backups', `training-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
new DatabaseSync(source).prepare('VACUUM INTO ?').run(target);
console.log('Backup written to', target);
