import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Check the approved offer contract against Hugo output. Stripe amounts are
// verified separately through read-only API and hosted-checkout checks.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.env.KEEGOID_PUBLIC_DIR || resolve(root, 'public'));
const links = JSON.parse(await readFile(resolve(root, 'data/service_links.json'), 'utf8'));
const html = route => readFile(resolve(output, route.replace(/^\//, ''), 'index.html'), 'utf8');
const text = value => value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const offers = [
  { slug: 'personal-ai-session', title: 'Personal AI assessment', initial: '$100', implementation: '$150', minutes: 60, anchor: 'personal-ai-session' },
  { slug: 'business-ai-assessment', title: 'Business AI assessment', initial: '$250', implementation: '$500', minutes: 90, anchor: 'business-ai-assessment' },
];

for (const offer of offers) {
  test(`${offer.title}: standalone assessment and optional implementation`, async () => {
    const page = await html(`/services/${offer.slug}/`);
    const copy = text(page);
    const entry = links[offer.slug];
    assert.match(entry.url, /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/);
    assert.match(entry.follow_up.url, /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/);
    assert.notEqual(entry.url, entry.follow_up.url);
    assert.notEqual(entry.price_id, entry.follow_up.price_id);
    assert.equal(page.split(`href="${entry.url}"`).length - 1, 2, 'Both primary CTAs buy only the initial assessment');
    assert.equal(page.split(`href="${entry.follow_up.url}"`).length - 1, 1, 'Implementation has its own purchase path');
    assert(copy.includes(`Pay for the initial assessment`));
    assert(copy.includes(`${offer.minutes}-minute virtual assessment`) || copy.includes(`${offer.minutes}-minute virtual personal AI assessment`));
    assert.match(copy, /You can stop after the assessment/);
    assert.match(copy, /demonstration/);
    assert.match(copy, /Before purchasing, agree the written scope/);
    const implementation = page.split('id="optional-implementation"')[1].split('<div class="get-started')[0];
    assert(!/\d+[ -]minute|timed session/i.test(text(implementation)), 'Implementation has no invented session duration');
    for (const tag of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      const meta = [...page.matchAll(/<meta\b[^>]*>/g)].map(match => match[0]).find(value => value.includes(tag));
      assert(meta?.includes(offer.initial) && meta.includes(offer.implementation), `${tag} includes both prices`);
    }
    for (const route of ['/', '/services/', `/services/${offer.slug}/`]) {
      const rendered = await html(route);
      const block = route === `/services/${offer.slug}/`
        ? rendered.match(/<aside class="price-panel"[\s\S]*?<\/aside>/)?.[0]
        : [...rendered.matchAll(/<article class="service-card">([\s\S]*?)<\/article>/g)].map(match => match[1]).find(value => value.includes(`href="/services/${offer.slug}/"`));
      assert(block, `${route} contains the offer`);
      assert(text(block).includes(`Initial assessment ${offer.initial}`), `${route}: initial price`);
      assert(text(block).includes(`Optional implementation ${offer.implementation}`), `${route}: optional price`);
      assert(text(block).includes('applicable tax'), `${route}: tax disclosure`);
    }
    const terms = await html('/terms/ai-consulting/');
    const section = terms.split(`id="${offer.anchor}"`)[1]?.split('<h2')[0];
    assert(section?.includes(offer.initial), 'Assessment terms agree with marketing');
    assert.match(text(section), /optional/);
  });
}

test('superseded prices and checkouts are absent from public offer pages', async () => {
  for (const route of ['/', '/services/', '/services/personal-ai-session/', '/services/business-ai-assessment/', '/terms/ai-consulting/']) {
    const rendered = await html(route);
    assert(!rendered.includes('https://buy.stripe.com/14A28r3hqaVZ5iGeAl9Zm00'), route);
    assert(!rendered.includes('https://buy.stripe.com/8x23cv7xGc03h1ogIt9Zm01'), route);
    assert(!rendered.includes('$750'), route);
  }
  const terms = await html('/terms/ai-consulting/');
  for (const anchor of ['personal-implementation-follow-up', 'business-implementation-follow-up']) assert(terms.includes(`id="${anchor}"`));
  assert(terms.includes('$150') && terms.includes('$500'));
  assert.match(text(terms), /Cancel before the scheduled session or assessment begins for a full refund/);
  assert.match(text(terms), /A purchase made under an earlier offer keeps its agreed scope and terms/);
});

test('Computer care and backups precede the AI services on both listings', async () => {
  const expected = [
    '/services/guilt-free-it/',
    '/services/backups/',
    '/services/personal-ai-session/',
    '/services/business-ai-assessment/',
    '/services/ai-implementation/',
  ];
  for (const route of ['/', '/services/']) {
    const page = await html(route);
    const cards = [...page.matchAll(/<article class="service-card">[\s\S]*?<h3><a href="([^"]+)"/g)];
    assert.deepEqual(cards.map(match => match[1]), expected, route);
    assert.match(page, /<h3><a href="\/services\/guilt-free-it\/">Guilt-Free IT<\/a><\/h3>/, route);
  }
});

test('Home and Services pair each care tier with its annual option before the client clicks', async () => {
  for (const route of ['/', '/services/']) {
    const page = await html(route);
    const card = page.match(/<article class="service-card">[\s\S]*?<\/article>/)?.[0];
    assert(card && card.includes('href="/services/guilt-free-it/"'), route);
    const copy = text(card);
    assert.match(copy, /Personal use \$30\/month or \$300\/year/);
    assert.match(copy, /Business use \$50\/month or \$500\/year/);
    assert.match(copy, /Pay for 10 months, get 12/);
    assert.match(copy, /Per computer, plus applicable sales tax/);
    assert([...card.matchAll(/href="([^"]+)"/g)].every(link => link[1] === '/services/guilt-free-it/'));
  }
});

test('Backup care prices exclude the client-owned license and checkout stays closed', async () => {
  const page = await html('/services/backups/');
  const copy = text(page);
  for (const amount of ['$10/month', '$100/year', '$99/year', '$199/year']) assert(copy.includes(amount), amount);
  assert.match(copy, /Backblaze bills you separately/);
  assert.match(copy, /online purchase isn’t open yet/);
  assert.match(copy, /Your backup keeps running as long as you keep your Backblaze subscription active/);
  assert(!page.includes('buy.stripe.com'));
  assert(!copy.includes('$25') && !copy.includes('including the Backblaze license'));
  assert.match(text(await html('/services/guilt-free-it/')), /Backblaze is billed separately/);
});

test('Guilt-Free IT preview separates estimates and existing-client help from payment', async () => {
  const page = await html('/services/guilt-free-it/');
  assert.match(page, /Choose your coverage/);
  assert.match(page, /data-annual-months="10"/);
  const fallback = text(page.split('id="gfit-fallback"')[1].split('class="gfit-total"')[0]);
  assert.match(fallback, /Personal use \$30\/month or \$300\/year/);
  assert.match(fallback, /Business use \$50\/month or \$500\/year/);
  assert.match(fallback, /Pay for 10 months, get 12/);
  assert.match(page, /data-amount="30" checked/);
  assert.match(page, /data-amount="50"/);
  assert.match(page, /USD, plus applicable sales tax/);
  assert.match(page, /mailto:support@keegoid\.com\?subject=Help%20with%20my%20Guilt-Free%20IT%20plan/);
  assert.equal([...page.matchAll(/<a class="button"/g)].length, 1);
  assert(!/buy\.stripe\.com|checkout\.stripe\.com|workers\.dev|<form\b/i.test(page));
  assert.match(page, /Your monthly maintenance update/);
});
