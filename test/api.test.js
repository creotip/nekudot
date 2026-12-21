import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nekudot-test-'));
const { server } = await import('../server.js');
let base, cookie = '';

before(() => new Promise((r) => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => { server.close(); fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true }); });

async function call(method, url, body, headers = {}) {
  const r = await fetch(base + url, {
    method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = r.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

test('requires auth', async () => {
  assert.equal((await call('GET', '/api/state')).status, 401);
});
test('setup is refused when coming through the tunnel', async () => {
  const r = await call('POST', '/api/setup', { passcode: 'secret123' }, { 'cf-connecting-ip': '1.2.3.4' });
  assert.equal(r.status, 403);
});
test('setup (local) seeds behaviors and logs in', async () => {
  assert.equal((await call('POST', '/api/setup', { passcode: 'short' })).status, 400);
  assert.equal((await call('POST', '/api/setup', { passcode: 'secret123' })).status, 200);
  const s = await call('GET', '/api/state');
  assert.equal(s.status, 200);
  assert.ok(s.body.behaviors.length >= 3);
});
test('login throttling and wrong passcode', async () => {
  const saved = cookie; cookie = '';
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/api/login', { passcode: 'nope' + i })).status, 401);
  assert.equal((await call('POST', '/api/login', { passcode: 'secret123' })).status, 429);
  cookie = saved;
});
test('award, undo, goal, redeem resets points', async () => {
  const { body: k } = await call('POST', '/api/kids', { name: 'נועה', goal: 4, reward: 'גלידה' });
  let s = (await call('GET', '/api/state')).body;
  const beh = s.behaviors.find((b) => b.points === 2);
  s = (await call('POST', '/api/award', { kid_id: k.id, behavior_id: beh.id })).body;
  assert.equal(s.kids[0].points, 2);
  const logId = s.log[0].id;
  s = (await call('POST', '/api/undo', { log_id: logId })).body;
  assert.equal(s.kids[0].points, 0);
  assert.equal((await call('POST', '/api/undo', { log_id: logId })).status, 404); // no double undo
  assert.equal((await call('POST', '/api/redeem', { kid_id: k.id })).status, 400);
  await call('POST', '/api/award', { kid_id: k.id, behavior_id: beh.id });
  await call('POST', '/api/award', { kid_id: k.id, behavior_id: beh.id });
  s = (await call('POST', '/api/redeem', { kid_id: k.id })).body;
  assert.equal(s.kids[0].points, 0);
});
test('points never go below zero; validation', async () => {
  const s = (await call('GET', '/api/state')).body;
  const kid = s.kids[0];
  const r = (await call('POST', '/api/award', { kid_id: kid.id, delta: -50, title: 'x' })).body;
  assert.equal(r.kids[0].points, 0);
  assert.equal((await call('POST', '/api/kids', { name: '', goal: 5 })).status, 400);
  assert.equal((await call('POST', '/api/kids', { name: 'a', goal: 5, color: 'red' })).status, 400);
});
test('static files are not traversable', async () => {
  const r = await fetch(base + '/..%2Fserver.js');
  assert.equal(r.status, 404);
  assert.equal((await fetch(base + '/')).status, 200);
});
