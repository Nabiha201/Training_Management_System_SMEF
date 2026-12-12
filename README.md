# SME Training Management System (demo)

Stack: React (Vite) + Bootstrap 5 + Node.js (Express) + SQLite (built into Node). Bootstrap and the Bangla font are bundled, so no CDN is needed.

## Run on localhost
1. Install Node.js (LTS, 22.13 or newer) from https://nodejs.org
2. **Windows:** double-click `start.bat`. The browser opens by itself.
   **Mac / Linux:** open a terminal in this folder and run `npm start`.
3. Public site: http://localhost:3000
   Admin panel: http://localhost:3000/#/admin  (username `admin`, password `Admin@123`)

The packages needed to run are already included, so no internet is needed to start the site.
Keep the terminal window open while using it. No `.env` file is needed.

## Application form
The online form follows the supplied paper form (Application_Form_HRD.pdf): photo, 15 personal and
business items, and 3 training questions. Added fields: gender (for the dashboard), district, and a
declaration with typed signature. A blank trade license number counts as "no trade license".
Admins can open any application and use **Print / Save as PDF**.

## Features
- Public list of upcoming programs, application form, status check (tracking number + mobile)
- Admin: add/delete programs, dashboard (gender, trade license, status), accept/reject, notification log
- Up to 40 seats per program. Any number of people may apply before the deadline; at most 40 can be accepted
- One application per mobile number / NID per program

## Notifications
- The applicant sees the result on the "Check status" page.
- SMS is **simulated** (logged only). To send real SMS, add your gateway call in `server/notify.js`.
- Email is simulated unless SMTP settings are in `.env` (see `.env.example`; for local use delete its `NODE_ENV`, `DEMO_DATA` and `TRUST_PROXY` lines).

## Admin password
Local default is `admin` / `Admin@123`. Setting `ADMIN_PASSWORD` in `.env` replaces it on the next start,
including for an existing database.

## Data folder
`data/training.db` holds everything. The packaged copy contains **sample** programs and applicants only.
To keep your own records, stop both sites and replace this `data` folder with the one from your old project.
For an empty system, delete the folder and set `DEMO_DATA=false` in `.env`. Back up with `npm run backup`.

## Hosting on Railway (free plan)
1. Push this folder to GitHub (`node_modules`, `data` and `.env` are not uploaded).
2. railway.com > New Project > Deploy from GitHub repo. Railway runs `npm install`, `npm run build`, `npm start`.
3. Variables: `NODE_ENV=production`, `TRUST_PROXY=1`, `ADMIN_PASSWORD=` (10+ characters, not `Admin@123`).
   Optional: `DEMO_DATA=true` for sample programs, SMTP settings for real emails.
4. Attach a volume with mount path `/app/data`, then deploy.
5. Settings > Networking > Generate Domain. Admin panel: add `/#/admin` to the link.

## Development
- Run `npm install` once (needs internet) before editing the code
- `npm test` runs the API tests
- After editing the React code, run `npm run build`, then `npm start`

