// Fictional sample data so the demo is not empty. Disable with DEMO_DATA=false.
import { today, addDays } from './dates.js';

export function seed(db) {
  const t = today();
  const addProgram = db.prepare(`INSERT INTO programs
    (title, description, venue, start_date, end_date, deadline) VALUES (?,?,?,?,?,?)`);
  const programs = [
    ['Digital Marketing for Small Businesses', 'Five days of practical sessions on social media promotion, online selling and digital payments for entrepreneurs.', 'Training Centre (sample venue), Agargaon, Dhaka', 20, 24, 10],
    ['Business Management for Women Entrepreneurs', 'Bookkeeping, costing, pricing, access to finance and business registration.', 'Sample venue, Chattogram', 30, 34, 18],
    ['Product Packaging and Branding', 'How to design packaging, meet labelling requirements and build a local brand.', 'Sample venue, Rajshahi', 40, 42, 28],
  ];
  for (const [title, desc, venue, start, end, deadline] of programs)
    addProgram.run(title, desc, venue, addDays(t, start), addDays(t, end), addDays(t, deadline));

  const addApp = db.prepare(`INSERT INTO applications
    (tracking_code, program_id, full_name, guardian_name, gender, date_of_birth, mobile, nid,
     district, permanent_address, education, business_name, business_type, has_trade_license, trade_license_no)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const districts = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Sylhet', 'Barishal', 'Rangpur', 'Mymensingh'];
  for (let i = 1; i <= 18; i++) {
    const licensed = i % 3 !== 0;
    addApp.run(`DEMO${String(i).padStart(4, '0')}`, (i % 3) + 1, `Sample Applicant ${i}`, 'Sample Guardian',
      i % 5 < 2 ? 'Female' : 'Male', '1995-01-15', `01300000${String(i).padStart(3, '0')}`,
      String(1000000000 + i), districts[i % districts.length], 'Sample address', 'HSC',
      `Sample Enterprise ${i}`, 'Trading', licensed ? 1 : 0, licensed ? `SAMPLE-${i}` : null);
  }
}
