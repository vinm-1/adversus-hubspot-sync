import { test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from '../src/http.js';

function mockFetch(responses) {
  const original = globalThis.fetch;
  let n = 0;
  globalThis.fetch = async () => {
    const r = responses[Math.min(n++, responses.length - 1)];
    if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200 });
  };
  return { calls: () => n, restore: () => { globalThis.fetch = original; } };
}

const timeout = () => Object.assign(new TypeError('fetch failed'), { cause: { code: 'UND_ERR_CONNECT_TIMEOUT' } });

test('nytt försök vid nätverksfel (timeout mot Adversus)', async () => {
  const m = mockFetch([timeout(), timeout(), { body: { leads: [1] } }]);
  try {
    assert.deepEqual(await request('https://x', {}, 5, 1), { leads: [1] });
    assert.equal(m.calls(), 3);
  } finally {
    m.restore();
  }
});

test('ger upp efter sista försöket med begripligt fel', async () => {
  const m = mockFetch([timeout()]);
  try {
    await assert.rejects(request('https://x', {}, 3, 1), /nätverksfel efter 3 försök: UND_ERR_CONNECT_TIMEOUT/);
    assert.equal(m.calls(), 3);
  } finally {
    m.restore();
  }
});

test('nytt försök vid 503, inte vid 400', async () => {
  const m = mockFetch([{ status: 503 }, { body: { ok: true } }]);
  try {
    assert.deepEqual(await request('https://x', {}, 5, 1), { ok: true });
  } finally {
    m.restore();
  }
  const m2 = mockFetch([{ status: 400 }]);
  try {
    await assert.rejects(request('https://x', {}, 5, 1), /400/);
    assert.equal(m2.calls(), 1);
  } finally {
    m2.restore();
  }
});
