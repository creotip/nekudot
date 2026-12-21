// נקודות — tiny zero-dependency server: node:http + node:sqlite.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3410);
const HOST = process.env.HOST || '127.0.0.1'; // cloudflared connects locally
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_DAYS = 90;

fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(path.join(DATA_DIR, 'nekudot.db'));
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS kids (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, emoji TEXT NOT NULL DEFAULT '🙂', color TEXT NOT NULL DEFAULT '#6c8cff',
  goal INTEGER NOT NULL DEFAULT 100, reward TEXT NOT NULL DEFAULT '',
  points INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS behaviors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL, emoji TEXT NOT NULL DEFAULT '⭐', points INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kid_id INTEGER NOT NULL REFERENCES kids(id) ON DELETE CASCADE,
  title TEXT NOT NULL, delta INTEGER NOT NULL, kind TEXT NOT NULL DEFAULT 'award',
  ts INTEGER NOT NULL, undone INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS log_ts ON log(ts DESC);
`);

// ---------- helpers ----------
const now = () => Date.now();
const getSetting = (k) => db.prepare('SELECT value FROM settings WHERE key=?').get(k)?.value;
const setSetting = (k, v) =>
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function hashPass(pass) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pass, salt, 32);
  return `${salt.toString('hex')}:${h.toString('hex')}`;
}
function checkPass(pass, stored) {
  if (!stored) return false;
  const [s, h] = stored.split(':');
  const calc = crypto.scryptSync(pass, Buffer.from(s, 'hex'), 32);
  const want = Buffer.from(h, 'hex');
  return calc.length === want.length && crypto.timingSafeEqual(calc, want);
}

const clientIp = (req) => req.headers['cf-connecting-ip'] || req.socket.remoteAddress || 'unknown';
const isLocalDirect = (req) =>
  ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
  !req.headers['cf-connecting-ip'] && !req.headers['x-forwarded-for'];

// brute-force limiter (in-memory): 5 failures → 15 min lock
const fails = new Map();
function lockedOut(ip) {
  const f = fails.get(ip);
  return f && f.until > now();
}
function recordFail(ip) {
  const f = fails.get(ip) || { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= 5) { f.until = now() + 15 * 60 * 1000; f.n = 0; }
  fails.set(ip, f);
}

function createSession(req, res) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions(token_hash,expires) VALUES(?,?)').run(sha(token), now() + SESSION_DAYS * 864e5);
  const secure = req.headers['x-forwarded-proto'] === 'https' || !!req.headers['cf-connecting-ip'];
  res.setHeader('Set-Cookie',
    `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure ? '; Secure' : ''}`);
}
function sessionOk(req) {
  const m = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  const row = db.prepare('SELECT expires FROM sessions WHERE token_hash=?').get(sha(m[1]));
  return !!row && row.expires > now();
}
setInterval(() => db.prepare('DELETE FROM sessions WHERE expires<?').run(now()), 3600e3).unref();

const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

function send(res, code, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...SEC_HEADERS, ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
const fail = (res, code, msg) => send(res, code, { error: msg });

async function readJson(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'json only');
  let size = 0; const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > 64 * 1024) throw new HttpError(413, 'too large');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
  catch { throw new HttpError(400, 'bad json'); }
}
class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }

// validation
const str = (v, max, name) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new HttpError(400, `invalid ${name}`);
  return v.trim();
};
const optStr = (v, max, name) => (v == null || v === '' ? '' : str(v, max, name));
const int = (v, min, max, name) => {
  if (!Number.isInteger(v) || v < min || v > max) throw new HttpError(400, `invalid ${name}`);
  return v;
};
const color = (v) => {
  if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new HttpError(400, 'invalid color');
  return v;
};
const id = (s) => { const n = Number(s); if (!Number.isInteger(n) || n < 1) throw new HttpError(400, 'bad id'); return n; };

// ---------- domain ----------
function state() {
  return {
    title: getSetting('title') || 'נקודות',
    kids: db.prepare('SELECT * FROM kids ORDER BY sort, id').all(),
    behaviors: db.prepare('SELECT * FROM behaviors ORDER BY sort, id').all(),
    log: db.prepare(`SELECT l.*, k.name AS kid_name FROM log l JOIN kids k ON k.id=l.kid_id
                     ORDER BY l.ts DESC, l.id DESC LIMIT 400`).all(),
  };
}
function addPoints(kidId, delta, title, kind = 'award') {
  const kid = db.prepare('SELECT points FROM kids WHERE id=?').get(kidId);
  if (!kid) throw new HttpError(404, 'kid not found');
  const next = Math.max(0, kid.points + delta);
  const applied = next - kid.points; // never go below zero
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE kids SET points=? WHERE id=?').run(next, kidId);
    db.prepare('INSERT INTO log(kid_id,title,delta,kind,ts) VALUES(?,?,?,?,?)').run(kidId, title, applied, kind, now());
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// ---------- routes ----------
async function api(req, res, url) {
  const p = url.pathname, m = req.method;

  if (p === '/api/status' && m === 'GET')
    return send(res, 200, { setup: !!getSetting('pass'), authed: sessionOk(req), canSetup: isLocalDirect(req) });

  if (p === '/api/setup' && m === 'POST') {
    if (getSetting('pass')) return fail(res, 409, 'already set up');
    if (!isLocalDirect(req)) return fail(res, 403, 'first-time setup is only allowed from the Mac itself (http://localhost)');
    const { passcode } = await readJson(req);
    if (typeof passcode !== 'string' || passcode.length < 6) return fail(res, 400, 'passcode must be at least 6 characters');
    setSetting('pass', hashPass(passcode));
    if (!db.prepare('SELECT 1 FROM behaviors LIMIT 1').get()) {
      const ins = db.prepare('INSERT INTO behaviors(title,emoji,points,sort) VALUES(?,?,?,?)');
      [['התלבשות לבד', '👕', 2], ['צחצוח שיניים', '🪥', 1], ['סידור החדר', '🧸', 3], ['עזרה בבית', '🤝', 2]]
        .forEach(([t, e, pts], i) => ins.run(t, e, pts, i + 1));
    }
    createSession(req, res);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/login' && m === 'POST') {
    const ip = clientIp(req);
    if (lockedOut(ip)) return fail(res, 429, 'too many attempts, try again later');
    const { passcode } = await readJson(req);
    if (typeof passcode !== 'string' || !checkPass(passcode, getSetting('pass'))) {
      recordFail(ip);
      return fail(res, 401, 'wrong passcode');
    }
    fails.delete(ip);
    createSession(req, res);
    return send(res, 200, { ok: true });
  }

  if (!sessionOk(req)) return fail(res, 401, 'unauthorized');

  if (p === '/api/logout' && m === 'POST') {
    const tok = /sid=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
    if (tok) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha(tok));
    return send(res, 200, { ok: true }, undefined, { 'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  if (p === '/api/state' && m === 'GET') return send(res, 200, state());

  if (p === '/api/export' && m === 'GET')
    return send(res, 200, { ...state(), log: db.prepare('SELECT * FROM log ORDER BY ts').all() }, undefined,
      { 'Content-Disposition': 'attachment; filename="nekudot-backup.json"' });

  if (p === '/api/settings' && m === 'PUT') {
    const b = await readJson(req);
    if (b.title !== undefined) setSetting('title', str(b.title, 40, 'title'));
    if (b.newPasscode !== undefined) {
      if (!checkPass(String(b.oldPasscode || ''), getSetting('pass'))) return fail(res, 403, 'wrong current passcode');
      if (typeof b.newPasscode !== 'string' || b.newPasscode.length < 6) return fail(res, 400, 'passcode must be at least 6 characters');
      setSetting('pass', hashPass(b.newPasscode));
      db.prepare('DELETE FROM sessions').run(); // sign out everywhere
      createSession(req, res);
    }
    return send(res, 200, { ok: true });
  }

  // kids
  if (p === '/api/kids' && m === 'POST') {
    const b = await readJson(req);
    const max = db.prepare('SELECT COALESCE(MAX(sort),0)+1 AS n FROM kids').get().n;
    const r = db.prepare('INSERT INTO kids(name,emoji,color,goal,reward,sort) VALUES(?,?,?,?,?,?)').run(
      str(b.name, 30, 'name'), optStr(b.emoji, 8, 'emoji') || '🙂', color(b.color || '#6c8cff'),
      int(b.goal ?? 100, 1, 100000, 'goal'), optStr(b.reward, 80, 'reward'), max);
    return send(res, 201, { id: Number(r.lastInsertRowid) });
  }
  let mm;
  if ((mm = /^\/api\/kids\/(\d+)$/.exec(p))) {
    const kid = id(mm[1]);
    if (m === 'PUT') {
      const b = await readJson(req);
      db.prepare('UPDATE kids SET name=?,emoji=?,color=?,goal=?,reward=? WHERE id=?').run(
        str(b.name, 30, 'name'), optStr(b.emoji, 8, 'emoji') || '🙂', color(b.color),
        int(b.goal, 1, 100000, 'goal'), optStr(b.reward, 80, 'reward'), kid);
      return send(res, 200, { ok: true });
    }
    if (m === 'DELETE') { db.prepare('DELETE FROM kids WHERE id=?').run(kid); return send(res, 200, { ok: true }); }
  }

  // behaviors
  if (p === '/api/behaviors' && m === 'POST') {
    const b = await readJson(req);
    const max = db.prepare('SELECT COALESCE(MAX(sort),0)+1 AS n FROM behaviors').get().n;
    const r = db.prepare('INSERT INTO behaviors(title,emoji,points,sort) VALUES(?,?,?,?)').run(
      str(b.title, 60, 'title'), optStr(b.emoji, 8, 'emoji') || '⭐', int(b.points, -1000, 1000, 'points'), max);
    return send(res, 201, { id: Number(r.lastInsertRowid) });
  }
  if ((mm = /^\/api\/behaviors\/(\d+)$/.exec(p))) {
    const bid = id(mm[1]);
    if (m === 'PUT') {
      const b = await readJson(req);
      db.prepare('UPDATE behaviors SET title=?,emoji=?,points=? WHERE id=?').run(
        str(b.title, 60, 'title'), optStr(b.emoji, 8, 'emoji') || '⭐', int(b.points, -1000, 1000, 'points'), bid);
      return send(res, 200, { ok: true });
    }
    if (m === 'DELETE') { db.prepare('DELETE FROM behaviors WHERE id=?').run(bid); return send(res, 200, { ok: true }); }
  }

  // award / undo / redeem
  if (p === '/api/award' && m === 'POST') {
    const b = await readJson(req);
    const kid = id(String(b.kid_id));
    if (b.behavior_id != null) {
      const bh = db.prepare('SELECT * FROM behaviors WHERE id=?').get(id(String(b.behavior_id)));
      if (!bh) return fail(res, 404, 'behavior not found');
      addPoints(kid, bh.points, `${bh.emoji} ${bh.title}`);
    } else {
      addPoints(kid, int(b.delta, -1000, 1000, 'delta'), str(b.title || 'ידני', 60, 'title'), 'manual');
    }
    return send(res, 200, state());
  }
  if (p === '/api/undo' && m === 'POST') {
    const b = await readJson(req);
    const row = db.prepare('SELECT * FROM log WHERE id=?').get(id(String(b.log_id)));
    if (!row || row.undone) return fail(res, 404, 'nothing to undo');
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE kids SET points=MAX(0, points-?) WHERE id=?').run(row.delta, row.kid_id);
      db.prepare('UPDATE log SET undone=1 WHERE id=?').run(row.id);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return send(res, 200, state());
  }
  if (p === '/api/redeem' && m === 'POST') {
    const b = await readJson(req);
    const kid = db.prepare('SELECT * FROM kids WHERE id=?').get(id(String(b.kid_id)));
    if (!kid) return fail(res, 404, 'kid not found');
    if (kid.points < kid.goal) return fail(res, 400, 'goal not reached yet');
    addPoints(kid.id, -kid.points, `🎁 מימוש פרס${kid.reward ? ': ' + kid.reward : ''}`, 'redeem'); // points reset
    return send(res, 200, state());
  }

  return fail(res, 404, 'not found');
}

// ---------- static ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
};
function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
    return fail(res, 404, 'not found');
  const cache = 'no-cache'; // always revalidate so app updates reach the phones immediately
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cache, ...SEC_HEADERS });
  fs.createReadStream(file).pipe(res);
}

export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'method not allowed');
    return serveStatic(req, res, url);
  } catch (e) {
    if (e instanceof HttpError) return fail(res, e.code, e.message);
    console.error('error:', e.message); // never log request bodies / credentials
    return fail(res, 500, 'server error');
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, HOST, () => console.log(`נקודות running on http://${HOST}:${PORT}  (data: ${DATA_DIR})`));
}
