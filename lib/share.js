// V0.17.1: an address a phone can actually reach, for invite and reset links.
//  - On "npm start": the Mac's own address on the Wi-Fi (http://192.168.x.x:3000), never "localhost" (on a phone, localhost is the phone).
//    Works for phones on the same Wi-Fi. Not https, so an iPhone may not allow the microphone.
//  - On "npm run share": a secure public address from Cloudflare (https://something.trycloudflare.com), so a phone anywhere can
//    open it and the microphone works. Needs cloudflared once: brew install cloudflared. No account needed.
//    V0.17.2: the link keeps running when SaDina is stopped and started again, so it stays the same through updates.
//  - PUBLIC_URL in .env always wins (a fixed address of your own).
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

let tunnelUrl = '';
export const shareUrl = () => tunnelUrl;

export function lanAddress() {
  const all = os.networkInterfaces(), list = [];
  for (const [name, addrs] of Object.entries(all)) for (const a of addrs || []) {
    if (a.family !== 'IPv4' && a.family !== 4) continue;
    if (a.internal || a.address.startsWith('169.254.')) continue;
    list.push({ name, address: a.address });
  }
  // Wi-Fi / Ethernet first (en0, en1, eth0, wlan0), then private ranges, then anything
  const rank = (x) => (/^(en|eth|wlan|wl)/.test(x.name) ? 0 : 2) + (/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(x.address) ? 0 : 1);
  return list.sort((a, b) => rank(a) - rank(b))[0]?.address || '';
}

const isLocalHost = (h) => /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|::1|0\.0\.0\.0)(:\d+)?$/i.test(String(h || ''));

// Where links should point, and how far they reach: 'set' (PUBLIC_URL), 'public' (the Cloudflare address), 'wifi', or 'here' (this Mac only)
export function linkBase(req, port) {
  if (process.env.PUBLIC_URL) return { base: process.env.PUBLIC_URL.replace(/\/+$/, ''), reach: 'set' };
  if (tunnelUrl) return { base: tunnelUrl, reach: 'public' };
  const proto = req.headers['x-forwarded-proto'] || req.protocol, host = req.headers.host || `localhost:${port}`;
  if (/\.trycloudflare\.com$/i.test(host)) return { base: `https://${host}`, reach: 'public' };
  if (!isLocalHost(host)) return { base: `${proto}://${host}`, reach: proto === 'https' ? 'public' : 'wifi' };
  const lan = lanAddress();
  return lan ? { base: `http://${lan}:${port}`, reach: 'wifi' } : { base: `${proto}://${host}`, reach: 'here' };
}

export const REACH_NOTE = {
  wifi: 'This link works only on a phone on the same Wi-Fi as this Mac, and an iPhone may not allow the microphone on it. For a link that works anywhere, with the microphone, stop SaDina and start it with: npm run share',
  here: 'This link only works on this Mac. Connect the Mac to Wi-Fi, or start SaDina with: npm run share',
};

// V0.17.2: the secure link runs on its own, apart from SaDina, so stopping and starting SaDina (an update) keeps the same link.
// Its address is kept in share.json next to the data; the next "npm run share" finds it still running and uses it again.
// "npm run share:new" stops it and makes a new one. It stops when the Mac restarts.
export async function startTunnel(port, dir, fresh = false) {
  const state = path.join(dir, 'share.json'), log = path.join(dir, 'share.log');
  const alive = (pid) => { try { process.kill(pid, 0); } catch { return false; }
    try { return /cloudflared/.test(execFileSync('ps', ['-p', String(pid), '-o', 'comm='], { encoding: 'utf8' })); } catch { return true; } };   // after a restart that number can be another program
  let old = null; try { old = JSON.parse(fs.readFileSync(state, 'utf8')); } catch {}
  if (old?.pid && alive(old.pid)) {
    if (!fresh && String(old.port) === String(port) && old.url) { tunnelUrl = old.url; return old.url; }
    try { process.kill(old.pid); } catch {}
  }
  let p;
  try { fs.writeFileSync(log, ''); const out = fs.openSync(log, 'a'); p = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${port}`], { detached: true, stdio: ['ignore', out, out] }); }
  catch { return ''; }
  const missing = await new Promise((res) => { p.on('error', (e) => res(e)); setTimeout(() => res(null), 300); });
  if (missing) {
    if (missing.code === 'ENOENT') console.log('\n  To share SaDina with phones anywhere, install cloudflared once:  brew install cloudflared\n  (no Homebrew? see developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads)\n  Then run: npm run share\n');
    else console.log('  Could not start the secure link: ' + missing.message);
    return '';
  }
  p.unref();
  for (let i = 0; i < 90; i++) {
    const m = (() => { try { return fs.readFileSync(log, 'utf8').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i); } catch { return null; } })();
    if (m) { tunnelUrl = m[0]; fs.writeFileSync(state, JSON.stringify({ pid: p.pid, port, url: tunnelUrl, started: new Date().toISOString() })); return tunnelUrl; }
    if (!alive(p.pid)) break;
    await new Promise(r => setTimeout(r, 500));
  }
  return '';
}
export function stopTunnel(dir) {
  try { const old = JSON.parse(fs.readFileSync(path.join(dir, 'share.json'), 'utf8')); process.kill(old.pid); fs.rmSync(path.join(dir, 'share.json')); return true; } catch { return false; }
}
