import express from 'express';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verifyPassword } from './db.js';
import { today, isDate } from './dates.js';
import { notify } from './notify.js';
import { toEnglishDigits, normalizeMobile } from './digits.js';
import { securityHeaders, rateLimit, branding } from './security.js';

const SESSION_MS = 8 * 60 * 60 * 1000;
const clean = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const PROGRAM_SELECT = `SELECT p.*,
  (SELECT COUNT(*) FROM applications a WHERE a.program_id = p.id) AS applicants,
  (SELECT COUNT(*) FROM applications a WHERE a.program_id = p.id AND a.status = 'accepted') AS accepted
  FROM programs p`;

const withState = (p) => ({
  ...p,
  seats_left: p.seats - p.accepted,
  is_open: p.deadline >= today() && p.accepted < p.seats,
});

function validateProgram(body) {
  const p = {
    title: clean(body.title), description: clean(body.description, 2000), venue: clean(body.venue, 300),
    start_date: clean(body.start_date), end_date: clean(body.end_date) || null,
    deadline: clean(body.deadline), seats: Number(body.seats || 40),
  };
  const errors = {};
  for (const f of ['title', 'description', 'venue']) if (!p[f]) errors[f] = 'Required';
  if (!isDate(p.start_date)) errors.start_date = 'Enter a valid date';
  if (!isDate(p.deadline)) errors.deadline = 'Enter a valid date';
  else if (p.deadline < today()) errors.deadline = 'Cannot be in the past';
  else if (p.deadline > p.start_date) errors.deadline = 'Must be on or before the start date';
  if (p.end_date && (!isDate(p.end_date) || p.end_date < p.start_date)) errors.end_date = 'Must be on or after the start date';
  if (!Number.isInteger(p.seats) || p.seats < 1 || p.seats > 40) errors.seats = 'Between 1 and 40';
  return { p, errors };
}

const BUSINESS_TYPES = ['Manufacturing', 'Service', 'Trading'];
const list = (v) => (Array.isArray(v) ? v.slice(0, 3) : []);
const lines = (v) => list(v).map((x) => clean(x, 300)).filter(Boolean);

function validPhoto(v) {
  const m = typeof v === 'string' && /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(v);
  return Boolean(m) && v.length <= 300_000 && Buffer.from(m[1], 'base64').subarray(0, 3).toString('hex') === 'ffd8ff';
}

function validateApplication(body) {
  const text = (f, max) => clean(body[f], max) || null;
  const number = (f) => (String(body[f] ?? '').trim() === '' ? null : Number(body[f]));
  const types = (Array.isArray(body.business_type) ? body.business_type : []).filter((t) => BUSINESS_TYPES.includes(t));
  const trainings = list(body.previous_trainings)
    .map((t) => Object.fromEntries(['name', 'place', 'duration', 'organizer', 'year'].map((k) => [k, clean(t?.[k])])))
    .filter((t) => Object.values(t).some(Boolean));
  const a = {
    name_bn: clean(body.name_bn), full_name: clean(body.full_name),
    guardian_name: clean(body.guardian_name), mother_name: clean(body.mother_name),
    gender: clean(body.gender), district: clean(body.district),
    permanent_address: clean(body.permanent_address, 500), mailing_address: clean(body.mailing_address, 500),
    date_of_birth: clean(body.date_of_birth), education: clean(body.education),
    nid: toEnglishDigits(clean(body.nid)).replace(/[\s-]/g, ''), landline: text('landline'),
    mobile: normalizeMobile(clean(body.mobile)),
    email: text('email'), website: text('website'),
    occupation: clean(body.occupation), experience_years: number('experience_years'),
    business_name: text('business_name'), business_type: types.join(', ') || null,
    trade_license_no: text('trade_license_no'), products: text('products', 500),
    established_year: number('established_year'),
    previous_trainings: JSON.stringify(trainings),
    reasons: JSON.stringify(lines(body.reasons)), other_needs: JSON.stringify(lines(body.other_needs)),
    photo: body.photo, signature_name: clean(body.signature_name),
  };
  a.has_trade_license = a.trade_license_no ? 1 : 0;

  const errors = {};
  for (const f of ['name_bn', 'full_name', 'guardian_name', 'mother_name', 'district', 'permanent_address',
    'mailing_address', 'education', 'occupation']) if (!a[f]) errors[f] = 'Required';
  if (!['Male', 'Female', 'Other'].includes(a.gender)) errors.gender = 'Select one';
  if (!isDate(a.date_of_birth) || a.date_of_birth >= today()) errors.date_of_birth = 'Enter a valid date of birth';
  if (!/^01[3-9]\d{8}$/.test(a.mobile)) errors.mobile = 'Enter an 11-digit mobile number, e.g. 017XXXXXXXX';
  if (!/^(\d{10}|\d{13}|\d{17})$/.test(a.nid)) errors.nid = 'NID must be 10, 13 or 17 digits';
  if (a.email && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(a.email)) errors.email = 'Enter a valid email';
  const within = (n, min, max) => n === null || (Number.isInteger(n) && n >= min && n <= max);
  if (a.experience_years === null || !within(a.experience_years, 0, 80)) errors.experience_years = 'Enter years as a number';
  if (!within(a.established_year, 1900, Number(today().slice(0, 4)))) errors.established_year = 'Enter a valid year';
  if (!lines(body.reasons).length) errors.reasons = 'Give at least one reason';
  if (!validPhoto(a.photo)) errors.photo = 'Attach a passport-size photo';
  if (!a.signature_name || body.declaration !== true) errors.signature_name = 'Type your name and tick the declaration';
  return { a, errors };
}

export function createApp(db, { production = false, trustProxy = 0, secureCookie = production, limits = production } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (trustProxy) app.set('trust proxy', trustProxy);
  app.use(securityHeaders(secureCookie));
  app.use(express.json({ limit: '500kb' }));

  const getProgram = (id) => {
    const row = db.prepare(`${PROGRAM_SELECT} WHERE p.id = ?`).get(Number(id) || 0);
    return row && withState(row);
  };

  const limit = (max, minutes) => (limits ? rateLimit(max, minutes) : (req, res, next) => next());

  // ---------- Public ----------
  app.get('/api/health', (req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ ok: true });
  });
  app.get('/api/config', (req, res) => res.json(branding(production)));

  app.get('/api/programs', (req, res) => {
    res.json(db.prepare(`${PROGRAM_SELECT} WHERE p.start_date >= ? ORDER BY p.start_date`).all(today()).map(withState));
  });

  app.get('/api/programs/:id', (req, res) => {
    const p = getProgram(req.params.id);
    p ? res.json(p) : res.status(404).json({ error: 'Program not found' });
  });

  app.post('/api/programs/:id/apply', limit(30, 60), (req, res) => {
    const program = getProgram(req.params.id);
    if (!program) return res.status(404).json({ error: 'Program not found' });
    if (program.deadline < today()) return res.status(409).json({ error: 'The application deadline has passed' });
    if (program.accepted >= program.seats) return res.status(409).json({ error: 'All seats are filled' });

    const { a, errors } = validateApplication(req.body || {});
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please correct the highlighted fields', errors });

    const row = { tracking_code: `TR${today().slice(2, 4)}-${randomBytes(5).toString('hex').toUpperCase()}`, program_id: program.id, ...a };
    const cols = Object.keys(row);
    try {
      db.prepare(`INSERT INTO applications (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`)
        .run(...Object.values(row));
    } catch (err) {
      if (String(err.message).includes('UNIQUE'))
        return res.status(409).json({ error: 'This mobile number or NID has already applied for this program' });
      throw err;
    }
    res.status(201).json({ tracking_code: row.tracking_code });
  });

  // Applicant needs BOTH tracking code and mobile number to see a result.
  app.post('/api/status', limit(30, 15), (req, res) => {
    const row = db.prepare(`SELECT a.id, a.full_name, a.status, a.tracking_code, p.title, p.start_date, p.venue
      FROM applications a JOIN programs p ON p.id = a.program_id
      WHERE a.tracking_code = ? AND a.mobile = ?`)
      .get(toEnglishDigits(clean(req.body?.tracking_code)).toUpperCase(), normalizeMobile(clean(req.body?.mobile)));
    if (!row) return res.status(404).json({ error: 'No application matches that tracking number and mobile number' });
    const message = db.prepare('SELECT message FROM notifications WHERE application_id = ? ORDER BY id DESC').get(row.id)?.message;
    const { id, ...safe } = row;
    res.json({ ...safe, message: message || null });
  });

  // ---------- Admin authentication ----------
  const readToken = (req) => /(?:^|;\s*)sid=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
  const failures = new Map();

  app.post('/api/admin/login', (req, res) => {
    const f = failures.get(req.ip);
    if (f && f.count >= 5 && Date.now() < f.until)
      return res.status(429).json({ error: 'Too many attempts. Try again in 5 minutes.' });
    const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(clean(req.body?.username));
    if (!admin || !verifyPassword(String(req.body?.password || ''), admin.password_hash)) {
      const count = f && Date.now() < f.until ? f.count + 1 : 1;
      failures.set(req.ip, { count, until: Date.now() + 5 * 60 * 1000 });
      return res.status(401).json({ error: 'Wrong username or password' });
    }
    failures.delete(req.ip);
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    const token = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(token, admin.id, Date.now() + SESSION_MS);
    res.cookie('sid', token, { httpOnly: true, sameSite: 'strict', secure: secureCookie, maxAge: SESSION_MS });
    res.json({ username: admin.username });
  });

  const admin = express.Router();
  admin.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const s = db.prepare('SELECT 1 FROM sessions WHERE token = ? AND expires_at > ?').get(readToken(req) || '', Date.now());
    s ? next() : res.status(401).json({ error: 'Please log in' });
  });

  admin.post('/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(readToken(req));
    res.clearCookie('sid').json({ ok: true });
  });

  admin.get('/stats', (req, res) => {
    const id = Number(req.query.program_id) || null;
    const stats = db.prepare(`SELECT COUNT(*) AS total,
      COALESCE(SUM(gender='Male'),0) AS male, COALESCE(SUM(gender='Female'),0) AS female,
      COALESCE(SUM(gender='Other'),0) AS other,
      COALESCE(SUM(has_trade_license=1),0) AS licensed, COALESCE(SUM(has_trade_license=0),0) AS unlicensed,
      COALESCE(SUM(status='pending'),0) AS pending, COALESCE(SUM(status='accepted'),0) AS accepted,
      COALESCE(SUM(status='rejected'),0) AS rejected
      FROM applications WHERE (?1 IS NULL OR program_id = ?1)`).get(id);
    res.json(stats);
  });

  admin.get('/programs', (req, res) => {
    res.json(db.prepare(`${PROGRAM_SELECT} ORDER BY p.start_date DESC`).all().map(withState));
  });

  admin.post('/programs', (req, res) => {
    const { p, errors } = validateProgram(req.body || {});
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Please correct the highlighted fields', errors });
    const info = db.prepare(`INSERT INTO programs (title, description, venue, start_date, end_date, deadline, seats)
      VALUES (?,?,?,?,?,?,?)`).run(p.title, p.description, p.venue, p.start_date, p.end_date, p.deadline, p.seats);
    res.status(201).json(getProgram(info.lastInsertRowid));
  });

  admin.delete('/programs/:id', (req, res) => {
    const info = db.prepare('DELETE FROM programs WHERE id = ?').run(Number(req.params.id) || 0);
    info.changes ? res.json({ ok: true }) : res.status(404).json({ error: 'Program not found' });
  });

  admin.get('/applications', (req, res) => {
    const id = Number(req.query.program_id) || null;
    const rows = db.prepare(`SELECT a.*, p.title AS program_title FROM applications a
      JOIN programs p ON p.id = a.program_id
      WHERE (?1 IS NULL OR a.program_id = ?1) ORDER BY a.id DESC`).all(id);
    res.json(rows.map(({ photo, ...row }) => row)); // photos are loaded one at a time
  });

  admin.get('/applications/:id', (req, res) => {
    const row = db.prepare(`SELECT a.*, p.title AS program_title FROM applications a
      JOIN programs p ON p.id = a.program_id WHERE a.id = ?`).get(Number(req.params.id) || 0);
    row ? res.json(row) : res.status(404).json({ error: 'Application not found' });
  });

  admin.patch('/applications/:id', async (req, res, next) => {
    try {
      const status = req.body?.status;
      if (!['accepted', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
      const row = db.prepare('SELECT * FROM applications WHERE id = ?').get(Number(req.params.id) || 0);
      if (!row) return res.status(404).json({ error: 'Application not found' });
      if (row.status === status) return res.status(409).json({ error: `Already ${status}` });
      const program = getProgram(row.program_id);
      if (status === 'accepted' && program.accepted >= program.seats)
        return res.status(409).json({ error: `All ${program.seats} seats are already filled` });
      // Seat check and update run synchronously, so two requests cannot both take the last seat.
      db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(status, row.id);
      res.json({ ok: true, notifications: await notify(db, row, program, status) });
    } catch (err) { next(err); }
  });

  admin.get('/notifications', (req, res) => {
    res.json(db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 200').all());
  });

  app.use('/api/admin', admin);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  const dist = fileURLToPath(new URL('../client/dist', import.meta.url));
  if (existsSync(dist)) app.use(express.static(dist));

  app.use((err, req, res, next) => {
    if (err.status && err.status < 500) return res.status(err.status).json({ error: 'Invalid request' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });
  return app;
}
