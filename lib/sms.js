// V0.13: sending a text message (for the invite link). Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM in .env.
// Without them nothing is sent from the server: the app opens Messages on the admin's own phone with the text filled in instead.
import { assertAllowed } from './providers.js';
const env = process.env;
export const smsReady = () => !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM);
export async function sendSms({ to, text }) {
  // Testing only: in mock mode with no SMS service, the message is written to DATA_DIR/last-sms.txt instead of being sent.
  if (env.MOCK === '1' && !smsReady()) { (await import('node:fs')).writeFileSync((env.DATA_DIR || './data') + '/last-sms.txt', `To: ${to}\n\n${text}`); return; }
  if (!smsReady()) throw new Error('Text messages are not set up');
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`;
  assertAllowed(url);   // sovereign mode: only if api.twilio.com is on the list
  const r = await fetch(url, {
    method: 'POST',
    headers: { authorization: 'Basic ' + Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: env.TWILIO_FROM, Body: text }),
  });
  if (!r.ok) throw new Error(`Text message failed (${r.status}): ${(await r.text()).slice(0, 200)}`);
}
