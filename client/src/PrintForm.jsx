import { useEffect, useState } from 'react';
import { api, fmt } from './api.js';
import { BUSINESS_TYPES, TRAINING_COLUMNS } from './formParts.js';

const parse = (s) => { try { return JSON.parse(s) || []; } catch { return []; } };

// One filled application, laid out in the order of the paper form, for printing or saving as PDF.
export default function PrintForm({ id, onClose }) {
  const [a, setA] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api(`/admin/applications/${id}`).then(setA).catch((e) => setError(e.message)); }, [id]);
  if (!a) return <p>{error || 'Loading…'}</p>;
  const row = (label, value) => <tr><th>{label}</th><td>{value || '—'}</td></tr>;
  const numbered = (title, items) => (
    <>
      <h3 className="h6 mt-3">{title}</h3>
      <table className="table table-sm"><tbody>{['ক', 'খ', 'গ'].map((l, i) => row(`${l})`, items[i]))}</tbody></table>
    </>
  );
  return (
    <div className="card card-body sheet">
      <div className="toolbar d-print-none">
        <button className="link" onClick={onClose}>← Back to applications</button>
        <button className="btn btn-brand" onClick={() => window.print()}>Print / Save as PDF</button>
      </div>
      <div className="toolbar">
        <div><h1 className="h3">আবেদন পত্র</h1><p>Tracking: {a.tracking_code} · Status: {a.status}</p></div>
        <div className="photo-box">{a.photo ? <img src={a.photo} alt="Applicant" /> : <span>ছবি</span>}</div>
      </div>
      <table className="table table-sm"><tbody>{row('প্রশিক্ষণের নাম', a.program_title)}</tbody></table>
      <h3 className="h6 mt-3">ব্যক্তিগত ও প্রতিষ্ঠানের তথ্য</h3>
      <table className="table table-sm"><tbody>
        {row('১. নাম (বাংলা)', a.name_bn)}
        {row('নাম (ইংরেজী)', a.full_name)}
        {row('২. পিতা/স্বামীর নাম', a.guardian_name)}
        {row('৩. মাতার নাম', a.mother_name)}
        {row('৪. স্থায়ী ঠিকানা', a.permanent_address)}
        {row('৫. পত্র যোগাযোগের ঠিকানা', a.mailing_address)}
        {row('জেলা / লিঙ্গ', `${a.district} / ${a.gender}`)}
        {row('৬. জন্ম তারিখ', fmt(a.date_of_birth))}
        {row('শিক্ষাগত যোগ্যতা', a.education)}
        {row('৭. জাতীয় পরিচয়পত্র নম্বর', a.nid)}
        {row('৮. ল্যান্ডফোন / মোবাইল', `${a.landline || '—'} / ${a.mobile}`)}
        {row('৯. ই-মেইল / ওয়েবসাইট', `${a.email || '—'} / ${a.website || '—'}`)}
        {row('১০. বর্তমান পেশা / অভিজ্ঞতা (বছর)', `${a.occupation || '—'} / ${a.experience_years ?? '—'}`)}
        {row('১১. প্রতিষ্ঠানের নাম', a.business_name)}
        {row('১২. ব্যবসা প্রতিষ্ঠানের ধরণ', BUSINESS_TYPES.map(([v, l]) => `${a.business_type?.includes(v) ? '☒' : '☐'} ${l}`).join('   '))}
        {row('১৩. ট্রেড লাইসেন্স নম্বর', a.trade_license_no)}
        {row('১৪. পণ্য/সেবাসমূহ', a.products)}
        {row('১৫. প্রতিষ্ঠার বছর', a.established_year)}
      </tbody></table>
      <h3 className="h6 mt-3">প্রশিক্ষণ সংক্রান্ত তথ্য — ১. ইতোপূর্বে গৃহীত প্রশিক্ষণ</h3>
      <table className="table table-sm">
        <thead><tr>{TRAINING_COLUMNS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
        <tbody>{[0, 1, 2].map((i) => (
          <tr key={i}>{TRAINING_COLUMNS.map(([k]) => <td key={k}>{parse(a.previous_trainings)[i]?.[k] || '—'}</td>)}</tr>
        ))}</tbody>
      </table>
      {numbered('২. এই প্রশিক্ষণে অংশগ্রহণের কারণ', parse(a.reasons))}
      {numbered('৩. অন্যান্য প্রশিক্ষণের প্রয়োজন', parse(a.other_needs))}
      <div className="toolbar signatures">
        <div>আবেদনপত্র গ্রহণকারীর স্বাক্ষর ও তারিখ</div>
        <div>{a.signature_name} ({a.created_at.slice(0, 10)})<br />আবেদনকারীর স্বাক্ষর ও তারিখ</div>
      </div>
    </div>
  );
}
