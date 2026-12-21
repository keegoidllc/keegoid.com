import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/guide-notices.js';

const schema = readFileSync(new URL('../migrations/0001_guide_notices.sql', import.meta.url), 'utf8');
const production = 'https://keegoid.com';
const preview = 'https://demo.keegoid-com.pages.dev';
const path = '/api/guide-notices';
const fields = { guide: 'daily', lang: 'en', email: 'Reader+week@example.org', website: '' };

// Exercise the actual SQL and constraints using SQLite with the D1 batch contract.
function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(schema);
  const db = {
    prepare: query => ({ bind: (...args) => () => ({
      success: true, results: sql.prepare(query).all(...args),
    }) }),
    async batch(statements) {
      sql.exec('BEGIN');
      try {
        const results = statements.map(run => run());
        sql.exec('COMMIT');
        return results;
      } catch (err) {
        sql.exec('ROLLBACK');
        throw err;
      }
    },
  };
  const count = () => sql.prepare('SELECT count(*) AS n FROM guide_requests').get().n;
  async function request(values = {}, { origin = production, headers = {}, env = { GUIDE_NOTICES: db }, body } = {}) {
    const request = new Request(origin + path, {
      method: 'POST', headers: { Origin: origin, Accept: 'application/json', 'CF-Connecting-IP': '192.0.2.7', ...headers },
      body: body ?? new URLSearchParams({ ...fields, ...values }),
    });
    return onRequest({ request, env });
  }
  return { db, sql, request, count };
}

test('Only guide intake invokes Pages Functions and it never lists addresses', async () => {
  const routes = JSON.parse(readFileSync(new URL('../static/_routes.json', import.meta.url)));
  assert.deepEqual(routes, { version: 1, include: [path], exclude: [] });
  const response = await onRequest({ request: new Request(production + path), env: {} });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('Allow'), 'POST');
});

test('One request per guide and address, with no signup status disclosure', async t => {
  const { request, count, sql } = fixture(t);
  for (const guide of ['daily', 'front-desk', 'show-sell']) {
    const first = await request({ guide, lang: 'es' });
    const repeat = await request({ guide, email: ' reader+week@example.ORG ' });
    for (const response of [first, repeat]) {
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Cache-Control'), 'no-store');
      assert.deepEqual(await response.json(), { ok: true });
    }
  }
  assert.equal(count(), 3);
  assert.equal(sql.prepare("SELECT count(*) AS n FROM guide_requests WHERE lang='es' AND email='reader+week@example.org'").get().n, 3);
  sql.exec(schema);
  assert.equal(count(), 3);
});

test('Intake requires a valid address, guide, locale and same-origin form', async t => {
  const { request, count } = fixture(t);
  for (const email of ['', 'a@', 'a..b@example.org', 'a\\nb@example.org', 'a@ex-ample..org', 'a@-test.org',
    'a@b.org,other@b.org', 'a'.repeat(65) + '@example.com']) {
    assert.equal((await request({ email })).status, 400);
  }
  for (const invalid of [{ guide: 'no-such-guide' }, { lang: 'de' }, { website: 'filled' }, { recipient: 'other' }]) {
    assert.equal((await request(invalid)).status, 400);
  }
  assert.equal((await request({}, { headers: { Origin: 'https://example.org' } })).status, 403);
  assert.equal((await request({}, { body: JSON.stringify(fields) })).status, 400);
  assert.equal((await request({}, { body: new URLSearchParams('guide=daily&guide=show-sell&lang=en&email=a%40example.com') })).status, 400);
  assert.equal((await request({ email: 'x'.repeat(4096) })).status, 400);
  assert.equal(count(), 0);
});

test('Preview accepts only test requests and cannot fall through to the production binding', async t => {
  const { db, count, request } = fixture(t);
  const options = { origin: preview, env: { GUIDE_NOTICES_PREVIEW: db } };
  assert.equal((await request({}, { origin: preview })).status, 503);
  assert.equal((await request({}, { env: options.env })).status, 503);
  assert.equal((await request({ email: 'reader@keegoid.com' }, options)).status, 400);
  assert.equal((await request({}, options)).status, 200);
  assert.equal(count(), 1);
});

test('A missing network identifier or full guide never yields a false confirmation', async t => {
  const { request, count, sql } = fixture(t);
  assert.equal((await request({}, { headers: { 'CF-Connecting-IP': '' } })).status, 503);
  assert.equal(count(), 0);
  sql.exec(`WITH RECURSIVE seq(n) AS (VALUES(1) UNION ALL SELECT n + 1 FROM seq WHERE n < 9999)
    INSERT INTO guide_requests (guide,email,lang,requested_at)
    SELECT 'daily', n || '@example.org', 'en', 1 FROM seq`);
  assert.equal((await request()).status, 200);
  assert.equal((await request()).status, 503);
  assert.equal((await request({ email: 'overflow@example.org' })).status, 503);
  assert.equal(count(), 10000);
  assert.equal((await request({ guide: 'front-desk' })).status, 200);
  assert.equal(count(), 10001);
});

test('Closed guides, busy senders and failed transactions never report a saved request', async t => {
  const { request, count, sql } = fixture(t);
  sql.exec("UPDATE guide_launches SET closed_at=unixepoch() WHERE guide='show-sell'");
  assert.equal((await request({ guide: 'show-sell' })).status, 410);
  for (let i = 0; i < 29; i++) assert.equal((await request()).status, 200);
  const busy = await request({ email: 'another@example.org' });
  assert.equal(busy.status, 429);
  assert.ok(busy.headers.get('Retry-After'));
  assert.equal(count(), 1);
  sql.exec('DROP TABLE guide_throttle');
  const failure = await request({ email: 'another@example.org' });
  assert.equal(failure.status, 503);
  assert.deepEqual(await failure.json(), { ok: false });
  assert.equal(count(), 1);
});

test('Plain POST works without JavaScript, in both languages, without echoing email', async t => {
  const { request, count } = fixture(t);
  for (const lang of ['es', 'en']) {
    const response = await request({ lang, email: lang + '@example.org' }, { headers: { Accept: 'text/html' } });
    assert.equal(response.status, 200);
    const page = await response.text();
    assert.ok(page.includes('lang="' + lang + '"'));
    assert.ok(page.includes(lang === 'es' ? '/es/daily/#paid-guide' : '/daily/#paid-guide'));
    assert(!page.includes('example.org'));
  }
  assert.equal(count(), 2);
});
