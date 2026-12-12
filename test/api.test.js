import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { today, addDays } from '../server/dates.js';

let server, base, cookie;
before(async () => {
  delete process.env.SMTP_HOST;
  server = createApp(openDb(':memory:', { demoData: false })).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

async function call(method, path, body, auth = true) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && cookie ? { Cookie: cookie } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json(), headers: res.headers };
}
const person = (n, extra = {}) => ({
  full_name: `P ${n}`, guardian_name: 'G', gender: n % 2 ? 'Male' : 'Female', date_of_birth: '1990-01-01',
  name_bn: 'ক', mother_name: 'M', permanent_address: 'x', mailing_address: 'x', occupation: 'Trader', experience_years: 2,
  reasons: ['learn'], signature_name: 'P', declaration: true,
  photo: `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64')}`,
  mobile: `017000000${String(n).padStart(2, '0')}`, nid: String(2000000000 + n), district: 'Dhaka',
  education: 'HSC', email: 'a@example.com', ...extra,
});
const program = (extra = {}) => ({
  title: 'T', description: 'D', venue: 'V', deadline: addDays(today(), 5), start_date: addDays(today(), 10), ...extra,
});

test('admin routes require login', async () => {
  assert.equal((await call('GET', '/admin/applications')).status, 401);
  assert.equal((await call('POST', '/admin/programs', program())).status, 401);
  assert.equal((await call('POST', '/admin/login', { username: 'admin', password: 'no' })).status, 401);
  const ok = await call('POST', '/admin/login', { username: 'admin', password: 'Admin@123' });
  assert.equal(ok.status, 200);
  cookie = ok.headers.get('set-cookie').split(';')[0];
});

test('program validation', async () => {
  assert.equal((await call('POST', '/admin/programs', program({ seats: 41 }))).status, 400);
  assert.equal((await call('POST', '/admin/programs', program({ deadline: addDays(today(), 20) }))).status, 400);
  const made = await call('POST', '/admin/programs', program());
  assert.equal(made.status, 201);
  assert.equal(made.body.seats, 40);
});

test('application validation and duplicates', async () => {
  assert.equal((await call('POST', '/programs/1/apply', person(1, { mobile: '123' }))).status, 400);
  assert.equal((await call('POST', '/programs/1/apply', person(1, { photo: 'data:text/html;base64,AAAA' }))).status, 400);
  assert.equal((await call('POST', '/programs/1/apply', person(1))).status, 201);
  assert.equal((await call('POST', '/programs/1/apply', person(1))).status, 409);
});

test('only 40 can be accepted; stats, notification and status check work', async () => {
  const codes = {};
  for (let n = 2; n <= 41; n++) {
    const r = await call('POST', '/programs/1/apply', person(n));
    assert.equal(r.status, 201);
    codes[n] = r.body.tracking_code;
  }
  const detail = (await call('GET', '/admin/applications/1')).body;
  assert.ok(detail.photo);
  assert.equal((await call('GET', '/admin/applications')).body[0].photo, undefined);
  const stats = (await call('GET', '/admin/stats')).body;
  assert.deepEqual([stats.total, stats.male, stats.female, stats.licensed], [41, 21, 20, 0]);
  for (let id = 1; id <= 40; id++)
    assert.equal((await call('PATCH', `/admin/applications/${id}`, { status: 'accepted' })).status, 200);
  assert.equal((await call('PATCH', '/admin/applications/41', { status: 'accepted' })).status, 409);
  assert.equal((await call('POST', '/programs/1/apply', person(50))).status, 409);
  assert.equal((await call('PATCH', '/admin/applications/41', { status: 'rejected' })).status, 200);
  const s = await call('POST', '/status', { tracking_code: codes[41], mobile: person(41).mobile }, false);
  assert.equal(s.body.status, 'rejected');
  assert.match(s.body.message, /not been accepted/);
  assert.equal((await call('POST', '/status', { tracking_code: codes[41], mobile: '01711111111' })).status, 404);
  assert.equal((await call('GET', '/admin/notifications')).body.length, 82);
});

test('deleting a program removes its applications; logout ends the session', async () => {
  assert.equal((await call('DELETE', '/admin/programs/1')).status, 200);
  assert.equal((await call('GET', '/admin/applications')).body.length, 0);
  assert.equal((await call('POST', '/admin/logout')).status, 200);
  assert.equal((await call('GET', '/admin/stats')).status, 401);
});

test('Bangla digits are accepted; hosted mode adds limits, headers and neutral branding', async () => {
  const db = openDb(':memory:', { demoData: true });
  const hosted = createApp(db, { production: true }).listen(0, '127.0.0.1');
  await new Promise((r) => hosted.once('listening', r));
  const url = `http://127.0.0.1:${hosted.address().port}/api`;
  const send = (path, body) => fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  const applied = await send('/programs/1/apply', person(60, { mobile: '০১৭১২৩৪৫৬৭৮', nid: '১২৩৪৫৬৭৮৯০' }));
  assert.equal(applied.status, 201);
  const { tracking_code } = await applied.json();
  assert.equal((await send('/status', { tracking_code, mobile: '+8801712345678' })).status, 200);

  const login = await send('/admin/login', { username: 'admin', password: 'Admin@123' });
  assert.match(login.headers.get('set-cookie'), /Secure/);
  const config = await fetch(`${url}/config`);
  assert.match(config.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal((await config.json()).siteName, 'SME Training Portal');

  let last;
  for (let i = 0; i < 31; i++) last = await send('/status', { tracking_code: 'X', mobile: 'Y' });
  assert.equal(last.status, 429);
  hosted.close();
});
