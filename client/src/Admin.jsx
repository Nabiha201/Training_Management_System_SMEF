import { Fragment, useCallback, useEffect, useState } from 'react';
import { api, fmt } from './api.js';
import Field from './Field.jsx';
import PrintForm from './PrintForm.jsx';

function Login({ onLogin }) {
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    try {
      await api('/admin/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      onLogin();
    } catch (err) { setError(err.message); }
  }
  return (
    <form className="card card-body mx-auto narrow" onSubmit={submit}>
      <h1>Admin login</h1>
      <Field col="mb-3" name="username" label="Username" autoComplete="username" />
      <Field col="mb-3" name="password" label="Password" type="password" autoComplete="current-password" />
      {error && <p className="alert alert-danger">{error}</p>}
      <button className="btn btn-brand">Log in</button>
    </form>
  );
}

function Split({ title, parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className="card card-body">
      <h3 className="h6">{title}</h3>
      <div className="bar">
        {parts.map((p) => p.value > 0 && <span key={p.label} style={{ flex: p.value, background: p.color }} />)}
      </div>
      {parts.map((p) => (
        <p className="legend" key={p.label}>
          <i style={{ background: p.color }} />{p.label}
          <b>{p.value}</b><small>{total ? Math.round((p.value / total) * 100) : 0}%</small>
        </p>
      ))}
    </div>
  );
}

function Dashboard({ stats }) {
  return (
    <>
      <div className="tiles">
        {[['Total applicants', stats.total], ['Pending', stats.pending], ['Accepted', stats.accepted], ['Rejected', stats.rejected]].map(([l, v]) => (
          <div className="card card-body tile" key={l}><small>{l}</small><strong>{v}</strong></div>
        ))}
      </div>
      <div className="two">
        <Split title="Applicants by gender" parts={[
          { label: 'Male', value: stats.male, color: '#2a78d6' },
          { label: 'Female', value: stats.female, color: '#eb6834' },
          ...(stats.other ? [{ label: 'Other', value: stats.other, color: '#1baf7a' }] : []),
        ]} />
        <Split title="Trade license" parts={[
          { label: 'Has trade license', value: stats.licensed, color: '#2a78d6' },
          { label: 'No trade license', value: stats.unlicensed, color: '#eb6834' },
        ]} />
      </div>
    </>
  );
}

function Applications({ rows, onDecide, busy }) {
  const [open, setOpen] = useState(null);
  const [filter, setFilter] = useState('all');
  const [viewing, setViewing] = useState(null);
  const shown = rows.filter((r) => filter === 'all' || r.status === filter);
  if (viewing) return <PrintForm id={viewing} onClose={() => setViewing(null)} />;
  return (
    <div className="card card-body">
      <div className="toolbar">
        <h2 className="h5">Applications ({shown.length})</h2>
        <select className="form-select w-auto mw-100" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status">
          {['all', 'pending', 'accepted', 'rejected'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="table-responsive">
        <table className="table table-sm align-middle">
          <thead><tr><th>Applicant</th><th>Program</th><th>Gender</th><th>District</th><th>Trade license</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {shown.map((a) => (
              <Fragment key={a.id}>
                <tr>
                  <td><button className="link" onClick={() => setOpen(open === a.id ? null : a.id)}>{a.full_name}</button><br /><small>{a.mobile}</small></td>
                  <td>{a.program_title}</td><td>{a.gender}</td><td>{a.district}</td>
                  <td>{a.has_trade_license ? 'Yes' : 'No'}</td>
                  <td><span className={`pill ${a.status}`}>{a.status}</span></td>
                  <td className="actions">
                    <button className="btn btn-sm btn-brand" disabled={busy || a.status === 'accepted'} onClick={() => onDecide(a, 'accepted')}>Accept</button>
                    <button className="btn btn-sm btn-danger" disabled={busy || a.status === 'rejected'} onClick={() => onDecide(a, 'rejected')}>Reject</button>
                  </td>
                </tr>
                {open === a.id && (
                  <tr className="details"><td colSpan="7">
                    <b>Tracking:</b> {a.tracking_code} · <b>NID:</b> {a.nid} · <b>Born:</b> {fmt(a.date_of_birth)} · <b>Occupation:</b> {a.occupation || '—'}<br />
                    <b>Business:</b> {a.business_name || '—'} ({a.business_type || '—'}) · <b>License no:</b> {a.trade_license_no || '—'}<br />
                    <button className="link" onClick={() => setViewing(a.id)}>View full application form</button>
                  </td></tr>
                )}
              </Fragment>
            ))}
            {!shown.length && <tr><td colSpan="7">No applications.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProgramManager({ programs, onChange, say }) {
  const [errors, setErrors] = useState({});
  async function add(e) {
    e.preventDefault();
    const form = e.target;
    try {
      await api('/admin/programs', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      form.reset(); setErrors({}); say('Program added. It is now visible on the public site.'); onChange();
    } catch (err) { setErrors(err.errors || {}); say(err.message, true); }
  }
  async function remove(p) {
    if (!window.confirm(`Delete "${p.title}"? Its ${p.applicants} application(s) will also be permanently deleted.`)) return;
    try {
      await api(`/admin/programs/${p.id}`, { method: 'DELETE' });
      say('Program deleted.'); onChange();
    } catch (err) { say(err.message, true); }
  }
  const f = (name, label, rest) => <Field name={name} label={label} error={errors[name]} {...rest} />;
  return (
    <>
      <form className="card card-body mb-3" onSubmit={add}>
        <h2 className="h5">Add a training program</h2>
        <div className="row g-3 mb-3">
          {f('title', 'Program title', { col: 'col-12' })}
          {f('description', 'Details about the program', { textarea: true, col: 'col-12' })}
          {f('venue', 'Venue', { col: 'col-12' })}
          {f('start_date', 'Starting date', { type: 'date' })}
          {f('end_date', 'End date', { type: 'date', optional: true })}
          {f('deadline', 'Last day of application', { type: 'date' })}
          {f('seats', 'Seats (max 40)', { type: 'number', min: 1, max: 40, defaultValue: 40 })}
        </div>
        <button className="btn btn-brand">Add program</button>
      </form>
      <div className="card card-body mb-3 table-responsive">
        <h2 className="h5">All programs</h2>
        <table className="table table-sm align-middle">
          <thead><tr><th>Title</th><th>Venue</th><th>Starts</th><th>Apply by</th><th>Applicants</th><th>Seats filled</th><th /></tr></thead>
          <tbody>
            {programs.map((p) => (
              <tr key={p.id}>
                <td>{p.title}</td><td>{p.venue}</td><td>{fmt(p.start_date)}</td><td>{fmt(p.deadline)}</td>
                <td>{p.applicants}</td><td>{p.accepted} / {p.seats}</td>
                <td><button className="btn btn-sm btn-danger" onClick={() => remove(p)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Admin() {
  const [auth, setAuth] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const [programId, setProgramId] = useState('');
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const say = (text, bad) => setNotice({ text, bad });

  const load = useCallback(async () => {
    try {
      const q = programId ? `?program_id=${programId}` : '';
      const [stats, programs, applications, notifications] = await Promise.all([
        api(`/admin/stats${q}`), api('/admin/programs'), api(`/admin/applications${q}`), api('/admin/notifications'),
      ]);
      setData({ stats, programs, applications, notifications }); setAuth(true);
    } catch (err) {
      if (err.status === 401) setAuth(false); else say(err.message, true);
    }
  }, [programId]);
  useEffect(() => { load(); }, [load]);

  async function decide(a, status) {
    if (!window.confirm(`${status === 'accepted' ? 'Accept' : 'Reject'} ${a.full_name}? The applicant will be notified.`)) return;
    setBusy(true);
    try {
      const r = await api(`/admin/applications/${a.id}`, { method: 'PATCH', body: { status } });
      say(`${a.full_name} ${status}. Notification: ${r.notifications.map((n) => `${n.channel} ${n.delivery}`).join(', ')}.`,
        r.notifications.some((n) => n.delivery === 'failed'));
    } catch (err) { say(err.message, true); }
    await load(); setBusy(false);
  }

  async function logout() {
    await api('/admin/logout', { method: 'POST' }).catch(() => {});
    setData(null); setAuth(false);
  }

  if (auth === false) return <Login onLogin={load} />;
  if (!data) return <p>{notice?.text || 'Loading…'}</p>;

  return (
    <>
      <div className="toolbar mb-3">
        <nav className="tabs">
          {['dashboard', 'applications', 'programs', 'notifications'].map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => { setTab(t); setNotice(null); }}>{t}</button>
          ))}
        </nav>
        <button className="link" onClick={logout}>Log out</button>
      </div>
      {notice && <p className={notice.bad ? 'alert alert-danger' : 'alert alert-success'} role="status">{notice.text}</p>}
      {(tab === 'dashboard' || tab === 'applications') && (
        <p>
          <select className="form-select w-auto mw-100" value={programId} onChange={(e) => setProgramId(e.target.value)} aria-label="Program">
            <option value="">All programs</option>
            {data.programs.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.accepted}/{p.seats} seats filled)</option>)}
          </select>
        </p>
      )}
      {tab === 'dashboard' && <Dashboard stats={data.stats} />}
      {tab === 'applications' && <Applications rows={data.applications} onDecide={decide} busy={busy} />}
      {tab === 'programs' && <ProgramManager programs={data.programs} onChange={() => { setProgramId(''); load(); }} say={say} />}
      {tab === 'notifications' && (
        <div className="card card-body mb-3 table-responsive">
          <h2 className="h5">Notification log</h2>
          <p className="text-muted">"Simulated" means recorded only; nothing was sent to the applicant's phone or inbox.</p>
          <table className="table table-sm align-middle">
            <thead><tr><th>Time (UTC)</th><th>Channel</th><th>To</th><th>Message</th><th>Delivery</th></tr></thead>
            <tbody>
              {data.notifications.map((n) => (
                <tr key={n.id}><td>{n.created_at}</td><td>{n.channel}</td><td>{n.recipient}</td><td>{n.message}</td><td>{n.delivery}</td></tr>
              ))}
              {!data.notifications.length && <tr><td colSpan="5">Nothing yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
