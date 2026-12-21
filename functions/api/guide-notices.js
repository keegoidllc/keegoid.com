// The public endpoint accepts requests only. It cannot read lists or trigger mail.
const guides = new Set(['daily', 'front-desk', 'show-sell']);
const formLimit = 2048;
const interval = 600;
// Count attempts equally, including repeats, so throttling does not expose membership.
const maxAttempts = 30;
const maxPendingPerGuide = 10000;

const messages = {
  200: ['Request received. We’ll email you when the guide is ready.', 'Solicitud recibida. Te avisaremos cuando la guía esté disponible.'],
  400: ['Check your email address and try again.', 'Revisa tu correo electrónico e inténtalo de nuevo.'],
  403: ['Use the form on the guide page.', 'Usa el formulario de la página de la guía.'],
  405: ['Use the form on the guide page.', 'Usa el formulario de la página de la guía.'],
  410: ['Launch requests for this guide have closed.', 'Ya no se aceptan solicitudes para esta guía.'],
  429: ['Try again in a few minutes.', 'Vuelve a intentarlo en unos minutos.'],
  503: ['We couldn’t confirm your request. Please try again later.', 'No pudimos confirmar tu solicitud. Inténtalo de nuevo más tarde.'],
};

function reply(request, status, lang = 'en', guide = '') {
  const headers = {
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  };
  if (status === 405) headers.Allow = 'POST';
  if (status === 429) headers['Retry-After'] = String(interval);
  if (request.headers.get('Accept')?.includes('application/json')) {
    return Response.json({ ok: status === 200 }, { status, headers });
  }
  // Plain HTML form fallback. Never reflect a submitted address or arbitrary text.
  const es = lang === 'es';
  const home = es ? '/es/' : '/';
  const link = guides.has(guide) ? home + guide + '/#paid-guide' : home;
  const message = messages[status][es ? 1 : 0];
  headers['Content-Type'] = 'text/html; charset=utf-8';
  return new Response(`<!doctype html><html lang="${es ? 'es' : 'en'}"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>Keegoid</title>
    <main><h1>Keegoid</h1><p>${message}</p><a href="${link}">${es ? 'Volver' : 'Go back'}</a></main></html>`, { status, headers });
}

async function readForm(request) {
  if (!request.body || !/^application\/x-www-form-urlencoded(?:;|$)/i.test(request.headers.get('Content-Type') || '')) return;
  if (Number(request.headers.get('Content-Length')) > formLimit) return;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0, raw = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > formLimit) {
      await reader.cancel();
      return;
    }
    raw += decoder.decode(value, { stream: true });
  }
  const fields = new URLSearchParams(raw + decoder.decode());
  for (const key of fields.keys()) {
    if (!['email', 'guide', 'lang', 'website'].includes(key) || fields.getAll(key).length !== 1) return;
  }
  return fields;
}

function validEmail(email) {
  const [local, domain, extra] = email.split('@');
  if (!domain || extra !== undefined || email.length > 254 || local.length > 64) return false;
  if (!/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+$/.test(local) || /^\.|\.$|\.\./.test(local)) return false;
  return domain.includes('.') && domain.split('.').every(label =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
}

// D1 executes the batch atomically. Duplicate requests keep their original language.
// The interval-specific counter is shared by all guides and never stores a raw IP.
async function save(db, ip, guide, email, lang) {
  const start = Math.floor(Date.now() / 1000 / interval) * interval;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(start + ':' + ip));
  const bucket = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  const pending = '(SELECT count(*) FROM guide_requests WHERE guide = guide_launches.guide)';
  const results = await db.batch([
    db.prepare('DELETE FROM guide_throttle WHERE interval_start < ?').bind(start),
    db.prepare(`INSERT INTO guide_throttle (bucket, interval_start, hits) VALUES (?, ?, 1)
      ON CONFLICT(bucket) DO UPDATE SET hits = min(hits + 1, ?) RETURNING hits`).bind(bucket, start, maxAttempts + 1),
    db.prepare(`SELECT closed_at, ${pending} AS pending FROM guide_launches WHERE guide = ?`).bind(guide),
    db.prepare(`INSERT INTO guide_requests (guide, email, lang, requested_at)
      SELECT guide, ?, ?, unixepoch() FROM guide_launches
      WHERE guide = ? AND closed_at IS NULL AND (SELECT hits FROM guide_throttle WHERE bucket = ?) <= ?
        AND ${pending} < ?
      ON CONFLICT(guide, email) DO NOTHING`).bind(email, lang, guide, bucket, maxAttempts, maxPendingPerGuide),
  ]);
  if (results.length !== 4 || !results.every(r => r.success) || !results[2].results.length) return 503;
  if (results[1].results[0].hits > maxAttempts) return 429;
  const state = results[2].results[0];
  if (state.closed_at !== null) return 410;
  return state.pending < maxPendingPerGuide ? 200 : 503;
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return reply(request, 405);
  const url = new URL(request.url);
  const preview = /^[a-z0-9-]+\.keegoid-com\.pages\.dev$/.test(url.hostname);
  if ((!preview && url.hostname !== 'keegoid.com') || url.protocol !== 'https:' ||
      request.headers.get('Origin') !== url.origin) return reply(request, 403);
  const form = await readForm(request).catch(() => null);
  const guide = form?.get('guide');
  const lang = form?.get('lang');
  const email = (form?.get('email') || '').trim().toLowerCase();
  if (!guides.has(guide) || !['en', 'es'].includes(lang) || !validEmail(email) || form.get('website') ||
      (preview && !/@(?:example\.(?:org|com|net)|[a-z0-9.-]+\.invalid)$/.test(email))) {
    return reply(request, 400, lang, guide);
  }
  const db = preview ? env.GUIDE_NOTICES_PREVIEW : env.GUIDE_NOTICES;
  const ip = request.headers.get('CF-Connecting-IP');
  if (!db || !ip) return reply(request, 503, lang, guide);
  try {
    const status = await save(db, ip, guide, email, lang);
    return reply(request, status, lang, guide);
  } catch {
    return reply(request, 503, lang, guide);
  }
}
