import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { seed } from './seed.js';

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [salt] = stored.split(':');
  return timingSafeEqual(Buffer.from(hashPassword(password, salt)), Buffer.from(stored));
}

export function openDb(file, { demoData = true } = {}) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, description TEXT NOT NULL, venue TEXT NOT NULL,
      start_date TEXT NOT NULL, end_date TEXT, deadline TEXT NOT NULL,
      seats INTEGER NOT NULL DEFAULT 40 CHECK (seats BETWEEN 1 AND 40),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_code TEXT UNIQUE NOT NULL,
      program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
      name_bn TEXT, full_name TEXT NOT NULL, guardian_name TEXT NOT NULL, mother_name TEXT,
      gender TEXT NOT NULL CHECK (gender IN ('Male','Female','Other')), district TEXT NOT NULL,
      permanent_address TEXT, mailing_address TEXT,
      date_of_birth TEXT NOT NULL, education TEXT NOT NULL, nid TEXT NOT NULL,
      landline TEXT, mobile TEXT NOT NULL, email TEXT, website TEXT,
      occupation TEXT, experience_years INTEGER,
      business_name TEXT, business_type TEXT,
      has_trade_license INTEGER NOT NULL, trade_license_no TEXT, products TEXT, established_year INTEGER,
      previous_trainings TEXT, reasons TEXT, other_needs TEXT, photo TEXT, signature_name TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (program_id, mobile), UNIQUE (program_id, nid)
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      channel TEXT NOT NULL, recipient TEXT NOT NULL, message TEXT NOT NULL,
      delivery TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const existing = db.prepare('SELECT * FROM admins ORDER BY id').get();
  // A password set in the environment also updates an existing database.
  if (existing && process.env.ADMIN_PASSWORD) {
    const username = process.env.ADMIN_USER || existing.username;
    if (username !== existing.username || !verifyPassword(process.env.ADMIN_PASSWORD, existing.password_hash)) {
      db.prepare('UPDATE admins SET username = ?, password_hash = ? WHERE id = ?')
        .run(username, hashPassword(process.env.ADMIN_PASSWORD), existing.id);
      db.exec('DELETE FROM sessions');
    }
  }

  if (!existing) {
    db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').run(
      process.env.ADMIN_USER || 'admin',
      hashPassword(process.env.ADMIN_PASSWORD || 'Admin@123'),
    );
    if (demoData) seed(db);
  }
  return db;
}
