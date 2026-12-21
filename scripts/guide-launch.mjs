// Operator command only. No automated trigger, public route or deploy-time execution.
const database = 'keegoid-guide-notices-production';
const sender = 'keegan@keegoid.com';
const gmail = 'https://gmail.googleapis.com/gmail/v1/users/me';
const titles = new Map([
  ['daily', 'Keegoid Daily'], ['front-desk', 'Keegoid Front Desk'], ['show-sell', 'Keegoid Show & Sell'],
]);

function notice(guide, lang) {
  const title = titles.get(guide);
  const es = lang === 'es';
  const url = 'https://keegoid.com/' + (es ? 'es/' : '') + guide + '/';
  const subject = es ? 'Ya está disponible ' + title : title + ' is available';
  const intro = es ? 'Ya está disponible la guía ' + title + '. Puedes verla aquí.'
    : title + ' is ready. Here’s where to find the guide.';
  const end = es ? 'Se solicitó un único aviso para esta dirección. Si no lo pediste, puedes ignorar este correo.'
    : 'A one-time notice was requested for this address. If you didn’t request it, you can ignore this email.';
  return { url, subject, text: [intro, url, end, 'Keegan · Keegoid LLC'].join('\r\n\r\n') };
}

function message(email, { subject, text }) {
  const encoded = Buffer.from(subject).toString('base64');
  const mime = [
    'From: Keegoid LLC <' + sender + '>', 'To: ' + email,
    'Subject: =?UTF-8?B?' + encoded + '?=', 'Date: ' + new Date().toUTCString(),
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64', '', Buffer.from(text).toString('base64').match(/.{1,76}/g).join('\r\n'),
  ].join('\r\n');
  return { raw: Buffer.from(mime).toString('base64url') };
}

function allowed(email) {
  return typeof email === 'string' && email.length <= 254 &&
    /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) &&
    !/(?:@|\.)(?:example\.(?:com|net|org)|invalid|example|test|localhost)$/.test(email);
}

// Use fixed destinations and discard transport errors instead of logging private data.
async function request(fetcher, url, token, data) {
  const response = await fetcher(url, {
    redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: token ? { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } : {},
    ...(data && { method: 'POST', body: JSON.stringify(data) }),
  });
  if (!response.ok) throw Error('Request failed');
  return token ? response.json() : response.text();
}

export async function launch(args, env, fetcher) {
  const [guide, action] = args;
  if (!titles.has(guide) || !(args.length === 1 || (args.length === 2 && action === '--send'))) {
    throw Error('Choose daily, front-desk or show-sell. Omit --send for offline preview.');
  }
  const copy = { en: notice(guide, 'en'), es: notice(guide, 'es') };
  if (!action) return { guide, preview: copy };
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: cf, KEEGOID_GUIDE_GMAIL_ACCESS_TOKEN: mail } = env;
  if (!/^[0-9a-f]{32}$/.test(account) || !cf || !mail) throw Error('Missing launch configuration.');
  let stage = 'public availability';
  try {
    for (const { url } of Object.values(copy)) {
      const html = await request(fetcher, url);
      if (!html.includes('data-guide-available="' + guide + '"') || html.includes('id="guide-notice"')) throw Error();
    }
    stage = 'sender verification';
    if ((await request(fetcher, gmail + '/profile', mail)).emailAddress !== sender) throw Error();
    stage = 'production database selection';
    const base = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/d1/database';
    const list = await request(fetcher, base + '?name=' + database, cf);
    const matches = list.result.filter(d => d.name === database);
    if (!list.success || matches.length !== 1 || !matches[0].uuid) throw Error();
    const endpoint = base + '/' + encodeURIComponent(matches[0].uuid) + '/query';
    async function query(sql, ...params) {
      const res = await request(fetcher, endpoint, cf, { sql, params });
      const row = res.result?.[0];
      if (!res.success || !row?.success || !Array.isArray(row.results)) throw Error();
      return row.results;
    }
    stage = 'closing intake';
    const closed = await query('UPDATE guide_launches SET closed_at = coalesce(closed_at, unixepoch()) WHERE guide = ? RETURNING guide', guide);
    if (closed[0]?.guide !== guide) throw Error();

    let accepted = 0, skipped = 0;
    for (;;) {
      // Claim before calling Gmail. An interruption leaves a held row for manual reconciliation.
      stage = 'claim';
      const [row] = await query(`UPDATE guide_requests SET claimed_at = unixepoch()
        WHERE guide = ? AND claimed_at IS NULL AND email = (
          SELECT email FROM guide_requests WHERE guide = ? AND claimed_at IS NULL
          ORDER BY requested_at, email LIMIT 1
        ) RETURNING email, lang`, guide, guide);
      if (!row) break;
      if (!allowed(row.email) || !Object.hasOwn(copy, row.lang)) { skipped++; continue; }
      stage = 'Gmail acceptance';
      const receipt = await request(fetcher, gmail + '/messages/send', mail, message(row.email, copy[row.lang]));
      if (!receipt.id) throw Error();
      stage = 'removing accepted request';
      const removed = await query('DELETE FROM guide_requests WHERE guide = ? AND email = ? AND claimed_at IS NOT NULL RETURNING 1 AS done', guide, row.email);
      if (removed.length !== 1) throw Error();
      accepted++;
    }
    stage = 'review count';
    const [status] = await query('SELECT count(*) AS held FROM guide_requests WHERE guide = ? AND claimed_at IS NOT NULL', guide);
    return { guide, accepted, skipped, held: status.held };
  } catch {
    throw Error('Launch stopped during ' + stage + '. Check held requests and Sent mail before retrying.');
  }
}

if (import.meta.main) {
  try {
    const result = await launch(process.argv.slice(2), process.env, fetch);
    console.log(JSON.stringify(result, null, 2));
    if (result.held) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
