import test from 'node:test';
import assert from 'node:assert/strict';
import { WEEK, detail, duration, reading, sections } from '../mods/usage-pace/model.js';
const now = 1797230000;
const provider = { name: 'Codex', observed_at: now, error: null };
const row = { label: '7d', used: 70, resets_at: now + 5 * 86400 };

test('weekly marker advances with time and only the excess is highlighted', () => {
  const a = reading(provider, row, now);
  const b = reading({ ...provider, observed_at: now + 86400 }, row, now + 86400);
  assert.ok(Math.abs(a.elapsed - 200 / 7) < 1e-10);
  assert.ok(Math.abs(b.elapsed - 300 / 7) < 1e-10);
  assert.equal(a.over, 70 - a.elapsed);
  assert.equal(reading(provider, { ...row, used: 10 }, now).over, 0);
});
test('expired quota never becomes a full allowance or reuses the marker', () => {
  const r = reading(provider, { ...row, resets_at: now }, now);
  assert.equal(r.used, null);
  assert.equal(r.remaining, null);
  assert.equal(r.elapsed, null);
  assert.equal(r.expired, true);
});
test('missing and implausible reset times suppress the marker, preserving measured use', () => {
  for (const resets_at of [null, undefined, NaN, now + WEEK + 1]) {
    const r = reading(provider, { ...row, resets_at }, now);
    assert.equal(r.elapsed, null);
    assert.equal(r.used, 70);
  }
});
test('stale and failed readings remain reference data without a pace judgment', () => {
  for (const p of [{ ...provider, error: 'offline' }, { ...provider, observed_at: now - 601 }]) {
    const r = reading(p, row, now);
    assert.equal(r.stale, true);
    assert.equal(r.elapsed, null);
    assert.equal(r.tone, 'dim');
    assert.equal(r.used, 70);
  }
});
test('unknown and invalid use are distinct from reported zero', () => {
  for (const used of [null, undefined, NaN, Infinity, false, '0', -1, 101]) {
    assert.equal(reading(provider, { ...row, used }, now).remaining, null);
  }
  assert.equal(reading(provider, { ...row, used: 0 }, now).remaining, 100);
});
test('five-hour usage has no weekly marker; remaining capacity drives its warning', () => {
  const r = reading(provider, { ...row, label: '5h', used: 96, resets_at: now + 3600 }, now);
  assert.equal(r.elapsed, null);
  assert.equal(r.remaining, 4);
  assert.equal(r.tone, 'blocked');
});
test('group across providers by time window and preserve unknown short quotas', () => {
  const data = sections([
    { ...provider, windows: [row] },
    { ...provider, name: 'Claude', windows: [{ ...row, label: '5h' }, { ...row, label: 'Fable · 7d' }] },
    { ...provider, name: 'Antigravity', windows: [{ ...row, label: 'Gemini · 5h' }, { ...row, label: 'Claude/GPT · 7d' }] }
  ], now);
  assert.deepEqual(data.short.map(r => r.name), ['Codex', 'Claude', 'Antigravity · Gemini']);
  assert.equal(data.short[0].remaining, null);
  assert.deepEqual(data.weekly.map(r => r.name), ['Codex', 'Claude · Fable', 'Antigravity · Claude/GPT']);
  assert.equal(duration('Gemini · 5h'), 18000);
  assert.equal(duration('Spend'), null);
});

test('a missing reading is not called reference data in its detail', () => {
  const missing = reading({ name: 'Codex', windows: [] }, null, now);
  assert.equal(missing.used, null);
  assert.doesNotMatch(detail(missing), /参考値/);
});
