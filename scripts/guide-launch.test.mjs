import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { launch } from './guide-launch.mjs';

const schema = readFileSync(new URL('../migrations/0001_guide_notices.sql', import.meta.url), 'utf8');
const env = { CLOUDFLARE_ACCOUNT_ID: 'a'.repeat(32), CLOUDFLARE_API_TOKEN: 'local-db', KEEGOID_GUIDE_GMAIL_ACCESS_TOKEN: 'local-mail' };
const database = 'keegoid-guide-notices-production';

function fixture(t, options = {}) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(schema);
  const sent = [];
  const queue = (guide, email, lang = 'en') => db.prepare('INSERT INTO guide_requests (guide,email,lang,requested_at) VALUES (?,?,?,1)').run(guide, email, lang);
  const fetcher = async (url, init) => {
    assert.equal(init.redirect, 'error');
    const {hostname, pathname, searchParams} = new URL(url);
    if (hostname === 'keegoid.com') {
      assert(!init.headers.Authorization);
      const slug = pathname.split('/').at(-2);
      return new Response(options.unready === pathname ? '<form id="guide-notice">' : '<a data-guide-available="' + slug + '">');
    }
    if (hostname === 'gmail.googleapis.com') {
      assert.equal(init.headers.Authorization, 'Bearer local-mail');
      if (pathname.endsWith('/profile')) return Response.json({emailAddress: options.account || 'keegan@keegoid.com'});
      assert.equal(pathname, '/gmail/v1/users/me/messages/send');
      const mime = Buffer.from(JSON.parse(init.body).raw, 'base64url').toString();
      const headers = mime.split('\r\n\r\n')[0];
      assert.equal((headers.match(/^(To|Cc|Bcc):/gmi) || []).length, 1);
      sent.push({ recipient: headers.match(/^To: (.+)$/m)[1], text: Buffer.from(mime.split('\r\n\r\n')[1], 'base64').toString() });
      if (options.timeout) throw Error('simulated private detail');
      return Response.json({id:'accepted'});
    }
    assert.equal(hostname, 'api.cloudflare.com');
    assert.equal(init.headers.Authorization, 'Bearer local-db');
    if (pathname.endsWith('/database')) {
      assert.equal(searchParams.get('name'), database);
      return Response.json({success:true, result:[{name: options.dbName || database, uuid: 'db'}]});
    }
    assert(pathname.endsWith('/database/db/query'));
    const { sql, params } = JSON.parse(init.body);
    if (options.deleteFails && sql.startsWith('DELETE')) return Response.json({ success:false });
    return Response.json({ success:true, result:[{success:true, results:db.prepare(sql).all(...params)}] });
  };
  return { db, sent, queue, run: (guide = 'daily') => launch([guide, '--send'], env, fetcher) };
}

test('Launch preview is offline, uses both languages and rejects ambiguous instructions', async () => {
  const result = await launch(['show-sell']);
  assert.match(result.preview.en.subject, /Keegoid Show & Sell/);
  assert.match(result.preview.es.text, /https:\/\/keegoid.com\/es\/show-sell\//);
  assert.match(result.preview.en.text, /If you didn’t request it/);
  assert.match(result.preview.es.text, /Si no lo pediste/);
  for (const args of [[], ['all'], ['daily','--force'], ['daily','--send','front-desk'], ['daily','--send']]) {
    await assert.rejects(launch(args, {}, () => assert.fail('unexpected request')), /Choose|Missing/);
  }
});

test('Launch requires bilingual availability, business sender and exact production database', async t => {
  for (const options of [{unready:'/daily/'}, {unready:'/es/daily/'}, {account:'wrong@example.org'}, {dbName:'keegoid-guide-notices-preview'}]) {
    const {db, run, sent} = fixture(t, options);
    await assert.rejects(run(), /Launch stopped/);
    assert.equal(db.prepare('SELECT count(*) AS n FROM guide_launches WHERE closed_at IS NOT NULL').get().n, 0);
    assert.equal(sent.length, 0);
  }
});

test('Concurrent launches claim once, isolate guides, preserve language and purge accepted addresses', async t => {
  const {db, queue, run, sent} = fixture(t);
  queue('daily','reader1@fixture.local');
  queue('daily','reader2@fixture.local','es');
  queue('front-desk','reader1@fixture.local');
  await Promise.all([run(), run()]);
  assert.equal((await run()).accepted, 0);
  assert.equal(sent.length, 2);
  assert.match(sent.find(m => m.recipient === 'reader1@fixture.local').text, /keegoid.com\/daily\//);
  assert.match(sent.find(m => m.recipient === 'reader2@fixture.local').text, /keegoid.com\/es\/daily\//);
  assert.deepEqual(db.prepare('SELECT guide FROM guide_requests').all().map(r => r.guide), ['front-desk']);
  assert.equal(db.prepare("SELECT closed_at FROM guide_launches WHERE guide='front-desk'").get().closed_at, null);
});

test('Launch skips reserved test domains and invalid recipients', async t => {
  const { queue, run, sent } = fixture(t);
  for (const email of ['sample@example.com', 'sample@test.invalid', 'a@x.dev\r\nCc:b@x.dev']) queue('daily', email);
  assert.deepEqual(await run(), {guide:'daily', accepted:0, skipped:3, held:3});
  assert.equal(sent.length, 0);
});

test('Uncertain deliveries and failed cleanup stay held without leaking details or retrying', async t => {
  for (const options of [{timeout:true}, {deleteFails:true}]) {
    const {queue, run, sent} = fixture(t, options);
    queue('daily','reader@fixture.local');
    await assert.rejects(run(), /^Error: Launch stopped during (Gmail acceptance|removing accepted request)\. Check held requests and Sent mail before retrying\.$/);
    assert.equal((await run()).held, 1);
    assert.equal(sent.length, 1);
  }
});
