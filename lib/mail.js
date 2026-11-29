// V4: sending email (for Forgot PIN). Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM in .env.
// Without them nothing is emailed: Forgot PIN tells the admin in the app instead.
import nodemailer from 'nodemailer';
const env = process.env;
export const mailReady = () => !!(env.SMTP_HOST && env.MAIL_FROM);
let tx = null;
export async function sendMail({ to, subject, text }) {
  // Testing only: in mock mode with no mail server, the email is written to DATA_DIR/last-mail.txt instead of being sent.
  if (env.MOCK === '1' && !env.SMTP_HOST) { (await import('node:fs')).writeFileSync((env.DATA_DIR || './data') + '/last-mail.txt', `To: ${to}\nSubject: ${subject}\n\n${text}`); return; }
  if (!mailReady()) throw new Error('Email is not set up');
  tx ||= nodemailer.createTransport({ host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), secure: Number(env.SMTP_PORT) === 465, auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined });
  await tx.sendMail({ from: env.MAIL_FROM, to, subject, text });
}
