import nodemailer from 'nodemailer';

const transport = () => process.env.SMTP_HOST && nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  connectionTimeout: 8000,
});

export function buildMessage(app, program, status) {
  const head = `Dear ${app.full_name}, your application (${app.tracking_code}) for "${program.title}"`;
  return status === 'accepted'
    ? `${head} has been ACCEPTED. Training starts on ${program.start_date} at ${program.venue}.`
    : `${head} has not been accepted. Thank you for applying; you are welcome to apply for future programs.`;
}

// SMS is simulated: replace the 'sms' record with a call to your SMS gateway.
// Email is sent for real only when SMTP_HOST is configured.
export async function notify(db, app, program, status) {
  const message = buildMessage(app, program, status);
  const record = db.prepare(`INSERT INTO notifications
    (application_id, channel, recipient, message, delivery) VALUES (?,?,?,?,?)`);
  record.run(app.id, 'sms', app.mobile, message, 'simulated');
  const results = [{ channel: 'sms', delivery: 'simulated' }];

  if (app.email) {
    let delivery = 'simulated';
    const mailer = transport();
    if (mailer) {
      try {
        await mailer.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: app.email,
          subject: `Training application ${status}`,
          text: message,
        });
        delivery = 'sent';
      } catch (err) {
        console.error('Email failed:', err.message);
        delivery = 'failed';
      }
    }
    record.run(app.id, 'email', app.email, message, delivery);
    results.push({ channel: 'email', delivery });
  }
  return results;
}
