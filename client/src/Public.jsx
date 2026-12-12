import { useContext, useEffect, useState } from 'react';
import { Brand } from './brand.js';
import { digitCheck, NID, MOBILE } from './formParts.js';
import { api, fmt } from './api.js';
import Field from './Field.jsx';
import districts from './districts.js';
import { BUSINESS_TYPES, TRAINING_COLUMNS, toPassportPhoto } from './formParts.js';

const LETTERS = ['ক', 'খ', 'গ'];

export function Programs() {
  const brand = useContext(Brand);
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/programs').then(setList).catch((e) => setError(e.message)); }, []);
  return (
    <>
      <div className="hero mb-4">
        <h1 className="h2 mb-1">{brand.orgName}</h1>
        <p className="mb-0">চলমান প্রশিক্ষণ কর্মসূচিতে অনলাইনে আবেদন করুন · Apply online. Each program has up to 40 seats.</p>
      </div>
      {error && <div className="alert alert-danger">{error}</div>}
      {list?.length === 0 && <p>No upcoming programs right now. Please check back later.</p>}
      <div className="row g-4">
        {list?.map((p) => {
          const filled = Math.round((p.accepted / p.seats) * 100);
          return (
            <div className="col-md-6 col-lg-4" key={p.id}>
              <article className="card h-100 shadow-sm">
                <div className="card-body d-flex flex-column">
                  <h2 className="h5">{p.title}</h2>
                  <p className="text-muted small">{p.description}</p>
                  <ul className="list-unstyled small">
                    <li><strong>Venue:</strong> {p.venue}</li>
                    <li><strong>Date:</strong> {fmt(p.start_date)}{p.end_date && ` – ${fmt(p.end_date)}`}</li>
                    <li><strong>Apply by:</strong> {fmt(p.deadline)}</li>
                  </ul>
                  <div className="mt-auto">
                    <div className="d-flex justify-content-between small"><span>{p.seats_left} seats left</span><span>{p.accepted}/{p.seats}</span></div>
                    <div className="progress mb-3" role="progressbar" aria-label="Seats filled" aria-valuenow={filled} aria-valuemin="0" aria-valuemax="100">
                      <div className="progress-bar bg-success" style={{ width: `${filled}%` }} />
                    </div>
                    {p.is_open
                      ? <a className="btn btn-brand w-100" href={`#/apply/${p.id}`}>আবেদন করুন · Apply</a>
                      : <button className="btn btn-secondary w-100" disabled>{p.seats_left === 0 ? 'আসন পূর্ণ · Seats full' : 'আবেদন বন্ধ · Closed'}</button>}
                  </div>
                </div>
              </article>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function Apply({ id }) {
  const brand = useContext(Brand);
  const [program, setProgram] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [code, setCode] = useState('');
  const [photo, setPhoto] = useState('');
  const [busy, setBusy] = useState(false);
  const [same, setSame] = useState(false);
  const [permanent, setPermanent] = useState('');
  const [mailing, setMailing] = useState('');
  useEffect(() => { api(`/programs/${id}`).then(setProgram).catch((e) => setMessage(e.message)); }, [id]);

  async function pickPhoto(e) {
    const file = e.target.files[0];
    setPhoto('');
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 1048576) {
      e.target.value = '';
      setErrors((x) => ({ ...x, photo: 'Photo must be JPG or PNG and no larger than 1 MB' }));
      return;
    }
    try {
      setPhoto(await toPassportPhoto(file));
      setErrors((x) => ({ ...x, photo: undefined }));
    } catch {
      setErrors((x) => ({ ...x, photo: 'Could not read this image. Use a JPG or PNG file.' }));
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage('');
    const data = new FormData(e.target);
    const rows = [0, 1, 2];
    const body = {
      ...Object.fromEntries(data),
      photo,
      declaration: data.has('declaration'),
      business_type: data.getAll('business_type'),
      reasons: rows.map((i) => data.get(`reasons_${i}`)),
      other_needs: rows.map((i) => data.get(`other_needs_${i}`)),
      previous_trainings: rows.map((i) => Object.fromEntries(TRAINING_COLUMNS.map(([k]) => [k, data.get(`training_${i}_${k}`)]))),
    };
    try {
      setCode((await api(`/programs/${id}/apply`, { method: 'POST', body })).tracking_code);
      window.scrollTo(0, 0);
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.errors ? `${err.message}: ${Object.values(err.errors)[0]}` : err.message);
    } finally { setBusy(false); }
  }

  if (code) return (
    <div className="card mx-auto text-center shadow-sm narrow">
      <div className="card-body py-5">
        <h1 className="h3 text-success">আবেদন জমা হয়েছে · Application submitted</h1>
        <p className="mt-3 mb-1">Your tracking number:</p>
        <p className="display-6 fw-bold code">{code}</p>
        <p className="text-muted">Save this number. You need it, with your mobile number, to check your status. Your application is pending review.</p>
        <button className="btn btn-outline-secondary d-print-none me-2" onClick={() => window.print()}>Print</button>
        <a className="btn btn-brand d-print-none" href="#/">Back to trainings</a>
      </div>
    </div>
  );
  if (!program) return <p>{message || 'Loading…'}</p>;
  if (!program.is_open) return <div className="alert alert-danger">Applications for this program are closed.</div>;

  const f = (name, label, extra) => <Field name={name} label={label} error={errors[name]} {...extra} />;
  const three = (name, title, required) => (
    <>
      <h3 className="h6 mt-4">{title}{required && <span className="req"> *</span>}</h3>
      {LETTERS.map((letter, i) => (
        <div className="input-group mb-2" key={letter}>
          <span className="input-group-text">{letter})</span>
          <input className="form-control" name={`${name}_${i}`} maxLength="300" aria-label={`${title} ${i + 1}`} required={required && i === 0} />
        </div>
      ))}
      {errors[name] && <div className="text-danger small">{errors[name]}</div>}
    </>
  );

  return (
    <div className="form-sheet mx-auto">
      <header className="text-center mb-4">
        <h1 className="h3 mb-1">{brand.orgName}</h1>
        <p className="small text-muted mb-2">{brand.orgAddress}</p>
        <h2 className="h4">আবেদন পত্র · Application Form</h2>
      </header>
      <div className="alert alert-success">
        <strong>প্রশিক্ষণের নাম (Training):</strong> {program.title}<br />
        <small>{program.venue} · {fmt(program.start_date)} · {program.seats_left} seats left</small>
      </div>
      <form onSubmit={submit}>
        <p className="small text-muted"><span className="req">*</span> চিহ্নিত ঘর অবশ্যই পূরণ করুন (required)</p>

        <fieldset className="section">
          <legend>ব্যক্তিগত তথ্য · Personal information</legend>
          <div className="row g-3">
            <div className="col-md-9">
              <div className="row g-3">
                {f('name_bn', 'নাম (বাংলা) · Name in Bangla', { col: 'col-12', lang: 'bn', maxLength: 150 })}
                {f('full_name', 'নাম (ইংরেজি) · Name in English', { col: 'col-12', maxLength: 150 })}
                <div className="col-12">
                  <span className="form-label d-block">লিঙ্গ · Gender<span className="req"> *</span></span>
                  {[['Male', 'পুরুষ · Male'], ['Female', 'নারী · Female']].map(([value, label]) => (
                    <div className="form-check form-check-inline" key={value}>
                      <input className="form-check-input" type="radio" name="gender" id={`g_${value}`} value={value} required />
                      <label className="form-check-label" htmlFor={`g_${value}`}>{label}</label>
                    </div>
                  ))}
                  {errors.gender && <div className="text-danger small">{errors.gender}</div>}
                </div>
              </div>
            </div>
            <div className="col-md-3 text-center">
              <div className="photo-box mb-2">{photo ? <img src={photo} alt="Photo preview" /> : <span>ছবি<br /><small>(পাসপোর্ট সাইজ)</small></span>}</div>
              <label className="visually-hidden" htmlFor="photo_file">Passport size photo</label>
              <input className="form-control form-control-sm" type="file" id="photo_file" accept="image/jpeg,image/png" onChange={pickPhoto} required />
              <div className="form-text">JPG/PNG, max 1 MB <span className="req">*</span></div>
              {errors.photo && <div className="text-danger small">{errors.photo}</div>}
            </div>
            {f('guardian_name', 'পিতা/স্বামীর নাম · Father/Husband name', { maxLength: 150 })}
            {f('mother_name', 'মাতার নাম · Mother name', { maxLength: 150 })}
            {f('permanent_address', 'স্থায়ী ঠিকানা · Permanent address', {
              col: 'col-12', textarea: true, maxLength: 500, value: permanent, onChange: (e) => setPermanent(e.target.value),
            })}
            <div className="col-12 mb-n2">
              <div className="form-check">
                <input className="form-check-input" type="checkbox" id="sameAddress" checked={same} onChange={(e) => setSame(e.target.checked)} />
                <label className="form-check-label" htmlFor="sameAddress">Mailing address is the same as permanent address</label>
              </div>
            </div>
            {f('mailing_address', 'পত্র যোগাযোগের ঠিকানা · Mailing address', {
              col: 'col-12', textarea: true, maxLength: 500, value: same ? permanent : mailing, readOnly: same,
              onChange: (e) => setMailing(e.target.value),
            })}
            {f('district', 'জেলা · District', { options: districts })}
            {f('date_of_birth', 'জন্ম তারিখ · Date of birth', { type: 'date' })}
            {f('education', 'শিক্ষাগত যোগ্যতা (সর্বশেষ) · Highest education', { maxLength: 150 })}
            {f('nid', 'জাতীয় পরিচয়পত্র নম্বর · NID number', { inputMode: 'numeric', ...digitCheck(NID, 'NID must be 10, 13 or 17 digits') })}
            {f('mobile', 'মোবাইল · Mobile', { type: 'tel', placeholder: '01XXXXXXXXX', ...digitCheck(MOBILE, 'Enter a valid 11-digit mobile number') })}
            {f('landline', 'ল্যান্ডফোন (যদি থাকে) · Landline', { type: 'tel', optional: true, maxLength: 20 })}
            {f('email', 'ই-মেইল (যদি থাকে) · Email', { type: 'email', optional: true })}
            {f('website', 'ওয়েবসাইট · Website', { optional: true })}
            {f('occupation', 'বর্তমান পেশা · Current occupation', { maxLength: 150 })}
            {f('experience_years', 'অভিজ্ঞতা (বছর) · Experience (years)', { type: 'number', min: 0, max: 80 })}
          </div>
        </fieldset>

        <fieldset className="section">
          <legend>প্রতিষ্ঠানের তথ্য · Business information (যদি থাকে / if any)</legend>
          <div className="row g-3">
            {f('business_name', 'প্রতিষ্ঠানের নাম · Organization name', { col: 'col-12', optional: true })}
            <div className="col-12">
              <span className="form-label d-block">ব্যবসা প্রতিষ্ঠানের ধরণ · Business type</span>
              {BUSINESS_TYPES.map(([value, label]) => (
                <div className="form-check form-check-inline" key={value}>
                  <input className="form-check-input" type="checkbox" name="business_type" id={`bt_${value}`} value={value} />
                  <label className="form-check-label" htmlFor={`bt_${value}`}>{label}</label>
                </div>
              ))}
            </div>
            {f('trade_license_no', 'ট্রেড লাইসেন্স নম্বর · Trade license no.', { optional: true, maxLength: 100 })}
            {f('established_year', 'প্রতিষ্ঠার বছর (ট্রেড লাইসেন্স অনুযায়ী) · Year established', { type: 'number', min: 1900, optional: true })}
            {f('products', 'পণ্য/সেবাসমূহ · Products/services', { col: 'col-12', textarea: true, optional: true, maxLength: 500 })}
          </div>
        </fieldset>

        <fieldset className="section">
          <legend>প্রশিক্ষণ সংক্রান্ত তথ্য · Training information</legend>
          <h3 className="h6">১. ইতোপূর্বে গৃহীত প্রশিক্ষণ · Previous training (optional)</h3>
          {LETTERS.map((letter, i) => (
            <div className="row g-2 mb-2" key={letter}>
              <div className="col-12 fw-bold">{letter})</div>
              {TRAINING_COLUMNS.map(([k, label], c) => (
                <div className={c === 0 || c === 3 ? 'col-md-3' : 'col-md-2'} key={k}>
                  <input className="form-control form-control-sm" name={`training_${i}_${k}`} maxLength="150" placeholder={label} aria-label={`${label} ${i + 1}`} />
                </div>
              ))}
            </div>
          ))}
          {three('reasons', '২. এই প্রশিক্ষণ কর্মসূচিতে আপনি কেন অংশগ্রহণ করতে চান? · Why do you want to join?', true)}
          {three('other_needs', '৩. আপনার অন্যান্য কী ধরণের প্রশিক্ষণের প্রয়োজন রয়েছে? · Other training you need')}
        </fieldset>

        <fieldset className="section">
          <legend>ঘোষণা · Declaration</legend>
          <div className="form-check mb-3">
            <input className="form-check-input" type="checkbox" name="declaration" id="declaration" required />
            <label className="form-check-label" htmlFor="declaration">আমি ঘোষণা করছি যে, উপরে প্রদত্ত সকল তথ্য সঠিক। · I declare that all information given above is true.</label>
          </div>
          <div className="row g-3">
            {f('signature_name', 'আবেদনকারীর স্বাক্ষর (পূর্ণ নাম লিখুন) · Signature (type your full name)', { maxLength: 150 })}
            <div className="col-md-6">
              <label className="form-label" htmlFor="today">তারিখ · Date</label>
              <input className="form-control" id="today" readOnly value={new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' })} />
            </div>
          </div>
        </fieldset>

        {message && <div className="alert alert-danger" role="alert">{message}</div>}
        <button className="btn btn-brand btn-lg w-100" disabled={busy || !photo}>{busy ? 'Submitting…' : 'আবেদন জমা দিন · Submit application'}</button>
      </form>
    </div>
  );
}

export function Status() {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    setResult(null); setError('');
    try {
      setResult(await api('/status', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }));
    } catch (err) { setError(err.message); }
  }
  const color = { pending: 'bg-warning text-dark', accepted: 'bg-success', rejected: 'bg-danger' };
  return (
    <div className="mx-auto narrow">
      <h1 className="h3 mb-3">আবেদনের অবস্থা · Application status</h1>
      <form className="card card-body mb-3" onSubmit={submit}>
        <label className="form-label" htmlFor="tracking_code">Tracking number</label>
        <input className="form-control mb-3" id="tracking_code" name="tracking_code" required maxLength="20" />
        <label className="form-label" htmlFor="mobile">Mobile number used in the application</label>
        <input className="form-control mb-3" id="mobile" name="mobile" type="tel" required maxLength="20" placeholder="01XXXXXXXXX" />
        <button className="btn btn-brand">Check status</button>
      </form>
      {error && <div className="alert alert-danger">{error}</div>}
      {result && (
        <div className="card card-body">
          <p className="mb-1"><strong>{result.full_name}</strong></p>
          <p className="mb-1">{result.title}</p>
          <p className="mb-0">Status: <span className={`badge text-capitalize ${color[result.status]}`}>{result.status}</span></p>
          {result.message && <p className="mt-3 mb-0">{result.message}</p>}
        </div>
      )}
    </div>
  );
}
