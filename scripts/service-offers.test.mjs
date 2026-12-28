import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { published } from './films.mjs';

// Check the approved offer contract against Hugo output. Stripe amounts are
// verified separately through read-only API and hosted-checkout checks.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.env.KEEGOID_PUBLIC_DIR || resolve(root, 'public'));
const links = JSON.parse(await readFile(resolve(root, 'data/service_links.json'), 'utf8'));
const html = route => readFile(resolve(output, route.replace(/^\//, ''), 'index.html'), 'utf8');
const text = value => value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const main = page => page.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? '';
const anchors = fragment => [...fragment.matchAll(/<a\b[^>]*\shref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
  .map(([, href, label]) => ({ href, label: text(label) }));
const businessLabel = 'Implementation &amp; training (optional)';
const offers = [
  { slug: 'personal-ai-session', title: 'Personal AI assessment', initial: '$100', implementation: '$150', label: 'Optional implementation', minutes: 60 },
  { slug: 'business-ai-assessment', title: 'Business AI Assessment', initial: '$250', implementation: '$500', label: businessLabel, minutes: 90 },
  { slug: 'ai-for-quotes', title: 'AI for Quotes', initial: '$125', implementation: '$500', label: businessLabel, minutes: 45 },
];

test('AI for Quotes has a separate initial purchase and shares only the business follow-up', () => {
  const quote = links['ai-for-quotes'];
  assert.equal(quote.follow_up_service, 'business-ai-assessment');
  assert(!Object.hasOwn(quote, 'follow_up'), 'Keep one source for the business implementation checkout');
  for (const key of ['url', 'price_id', 'product_id']) {
    const values = offers.map(({ slug }) => links[slug][key]);
    assert.equal(new Set(values).size, offers.length, 'Each assessment needs a distinct ' + key);
  }
});

for (const offer of offers) {
  test(`${offer.title}: standalone service and optional implementation`, async () => {
    const setup = offer.slug === 'ai-for-quotes';
    const page = await html(`/services/${offer.slug}/`);
    const copy = text(page);
    const entry = links[offer.slug];
    const followUp = links[entry.follow_up_service ?? offer.slug].follow_up;
    assert.match(entry.url, /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/);
    assert.match(entry.product_id, /^prod_[A-Za-z0-9]+$/);
    assert.match(entry.price_id, /^price_[A-Za-z0-9]+$/);
    assert.match(followUp.url, /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+$/);
    for (const key of ['url', 'price_id', 'product_id']) assert.notEqual(entry[key], followUp[key], key);
    const purchase = page.match(/<div class="get-started follow-up-purchase">[\s\S]*?<\/div>/)?.[0];
    assert(purchase, 'Missing implementation checkout');
    const checkoutLinks = block => anchors(block).map(a => a.href).filter(url => url.startsWith('https://buy.stripe.com/'));
    assert.deepEqual(checkoutLinks(page.replace(purchase, '')), [entry.url, entry.url], 'Both primary CTAs buy only the initial service');
    assert.deepEqual(checkoutLinks(purchase), [followUp.url], 'Implementation has its own purchase path');
    assert(anchors(purchase).some(a => a.href === followUp.terms_url));
    assert.match(text(purchase), /scope.*before paying/i);
    assert.match(copy, /one-time/i);
    if (setup) {
      assert.match(copy, /Pay for my quote setup/);
      assert(copy.includes(`${offer.minutes}-minute virtual setup`));
      assert.doesNotMatch(copy, /initial assessment|pay for the assessment/i);
    } else {
      assert(copy.includes('Pay for the initial assessment'));
      assert(copy.includes(`${offer.minutes}-minute virtual assessment`) || copy.includes(`${offer.minutes}-minute virtual personal AI assessment`));
      assert.match(copy, /You can stop after the assessment/);
      assert.match(copy, /demonstration/);
    }
    assert.match(copy, /Before purchasing, agree the written scope/);
    const implementation = page.split('id="optional-implementation"')[1].split('<div class="get-started')[0];
    assert(!/\d+[ -]minute|timed session/i.test(text(implementation)), 'Implementation has no invented session duration');
    for (const tag of ['name="description"', 'property="og:description"', 'name="twitter:description"']) {
      const meta = [...page.matchAll(/<meta\b[^>]*>/g)].map(match => match[0]).find(value => value.includes(tag));
      assert(meta?.includes(offer.initial) && meta.includes(offer.implementation), `${tag} includes both prices`);
    }
    const routes = ['/services/' + offer.slug + '/'];
    if (offer.slug !== 'personal-ai-session') routes.push('/pricing/');
    for (const route of routes) {
      const rendered = await html(route);
      const block = route === `/services/${offer.slug}/`
        ? rendered.match(/<aside class="price-panel"[\s\S]*?<\/aside>/)?.[0]
        : [...rendered.matchAll(/<article class="service-card">([\s\S]*?)<\/article>/g)].map(match => match[1]).find(value => value.includes(`href="/services/${offer.slug}/"`));
      assert(block, `${route} contains the offer`);
      assert(text(block).includes(`${setup ? 'Quote setup' : 'Initial assessment'} ${offer.initial}`), `${route}: initial price`);
      assert(text(block).includes(`${offer.label} ${offer.implementation}`), `${route}: optional price`);
      assert(text(block).includes('applicable tax'), `${route}: tax disclosure`);
    }
    const terms = await html('/terms/ai-consulting/');
    assert(anchors(page).some(a => a.href === '/terms/ai-consulting/#' + offer.slug));
    const section = terms.split(`id="${offer.slug}"`)[1]?.split('<h2')[0];
    assert(section?.includes(offer.initial), 'Service terms agree with marketing');
    assert.match(text(section), /optional/);
  });
}

test('superseded prices and checkouts are absent from public offer pages', async () => {
  for (const route of ['/', '/pricing/', ...offers.map(o => `/services/${o.slug}/`), '/terms/ai-consulting/']) {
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

test('Homepage leads to computer help, AI consulting, the series and the blog', async () => {
  assert.match(await html('/'), /<title>Keegoid<\/title>/);
  const doc = await html('/');
  const home = main(doc);
  const destinations = anchors(home).map(link => link.href);
  for (const route of ['/guilt-free-it/', '/ai/', '/services/ai-for-quotes/', '/longevity/']) {
    assert(anchors(doc).some(a => a.href === route), `Missing homepage path to ${route}`);
  }
  assert.match(home, /id="posts"/);
  const inquiry = 'mailto:support@keegoid.com?subject=Help%20choosing%20a%20Keegoid%20service';
  for (const route of ['/', '/pricing/']) {
    assert(anchors(await html(route)).some(a => a.href === inquiry), route);
  }
  assert(destinations.includes('/posts/more-possible-together/'), 'Keep the pinned introduction');
  const posts = destinations.filter(href => href.startsWith('/posts/'));
  assert(posts.some(href => href !== '/posts/more-possible-together/'), 'Link to recent posts');
  assert(!posts.some(href => href.includes('syntax_highlighting_test')), 'Exclude the demo post');
  for (const post of posts) assert(main(await html(post)).includes('href="/#posts"'), post);
});

test('Both languages introduce the hosts and cover health and longevity across studies', async () => {
  for (const [prefix, hosts, scope, study] of [
    ['/', 'Meet the hosts', 'health and longevity', 'one human study at a time'],
    ['/es/', 'Conoce a los presentadores', 'salud y longevidad', 'estudios en personas'],
  ]) {
    const route = prefix + 'longevity/';
    const home = await html(prefix);
    const series = await html(route);
    const terms = await html(prefix + 'terms/longevity/');
    const links = anchors(home).map(a => a.href);
    assert(links.includes(route), prefix);
    assert(!links.includes(route + '#hosts'), prefix);
    assert(!links.includes(route + '#tuesday'), prefix);
    for (const id of ['hosts', 'tuesday', 'scene']) {
      assert(main(series).includes(`id="${id}"`), route);
    }
    assert(text(main(series)).includes(hosts), route);
    assert(text(main(terms)).includes(scope), prefix);
    for (const tag of ['description', 'og:description', 'twitter:description']) {
      const description = series.match(new RegExp(`<meta (?:name|property)="${tag}" content="([^"]+)"`))?.[1];
      assert(description?.includes(study), `${route} ${tag}`);
    }
    for (const page of [home, series, terms]) {
      assert.doesNotMatch(page, /Follow peptide research|newsletter about peptide research|boletín sobre la investigación de péptidos/i);
      assert.doesNotMatch(page, /Remember Tuesday|Acuérdate del martes|job interview next Tuesday|próximo martes tengo una entrevista/i);
    }
  }
});

test('Free film sections distinguish the two series and link only to published films', async () => {
  for (const home of ['/', '/es/']) {
    const es = home === '/es/';
    for (const [slug, name, destination] of [
      ['daily', 'Longevity, Reconsidered', 'longevity/#hosts'],
      ['front-desk', 'Keegoid Tech', '#delegation'],
    ]) {
      const page = main(await html(home + slug + '/'));
      const films = page.match(/<section class="guide-films" id="films"[\s\S]*?<\/section>/)?.[0];
      assert.ok(films, slug);
      assert.ok(page.indexOf('id="guide-offer"') < page.indexOf(films) && page.indexOf(films) < page.indexOf('id="systems"'));
      assert.ok(text(films).includes(name));
      const listed = await published(slug);
      const ready = listed.map(film => film.routes[es ? 'es' : 'en']);
      assert.deepEqual([...films.matchAll(/<img src="?([^"\s>]+\/)/g)].map(match => match[1]), listed.map(film => `/films/${film.id}/${es ? 'es' : 'en'}/`));
      if (ready.length) {
        assert.doesNotMatch(text(films), /Coming soon|Próximamente/);
        assert.match(text(films), es ? /Ver los cortos.*gratis.*sin registrarte/ : /Watch the films.*free.*No signup required/);
      } else assert.match(text(films), es ? /Próximamente.*Ver los cortos.*gratis.*sin registrarte/ : /Coming soon.*Watch the films.*free.*No signup required/);
      assert.deepEqual(anchors(films).map(a => a.href), [...ready, home + destination]);
      const [path, id] = (home + destination).split('#');
      assert.ok(main(await html(path)).includes(`id="${id}"`));
      assert.doesNotMatch(films, /<video|<iframe|<form|\.mp4|\$\d/i);
    }
    assert.doesNotMatch(main(await html(home + 'show-sell/')), /id="films"/);
  }
});

test('AI guide leads to business sessions and scoped implementation, series to free signup', async () => {
  const guide = anchors(main(await html('/ai/')));
  for (const slug of ['ai-for-quotes', 'business-ai-assessment', 'ai-implementation']) {
    assert(guide.some(link => link.href === `/services/${slug}/`), slug);
  }
  const series = anchors(main(await html('/longevity/')));
  const signup = 'https://longevityreconsidered.substack.com/subscribe';
  assert(series.some(link => link.href === signup && /\bfree\b/i.test(link.label)), 'Free Substack signup');
});

test('Free newsletter signup leads to publication terms and reader privacy', async () => {
  const route = '/terms/longevity/';
  const series = anchors(main(await html('/longevity/')));
  const signup = 'https://longevityreconsidered.substack.com/subscribe';
  const subscriptionLinks = series.map(link => link.href).filter(href => href === signup || href === route);
  assert.deepEqual(subscriptionLinks, [signup, route, signup, route]);
  assert(anchors(main(await html('/terms/'))).some(link => link.href === route));

  const terms = main(await html(route));
  const links = anchors(terms).map(link => link.href);
  assert.match(terms, /id="privacy"/);
  for (const href of ['#privacy', 'mailto:support@keegoid.com', 'https://substack.com/tos', 'https://substack.com/privacy']) {
    assert(links.includes(href), href);
  }
  assert.match(text(terms), /Subscribing is free/);
  assert.match(text(terms), /first three issues.*will remain free/i);
  assert.doesNotMatch(terms, /buy\.stripe\.com|checkout\.stripe\.com|<form\b|\$\d/i);
});

test('Landing pages distinguish both GitHub profiles and prioritize the hero', async () => {
  for (const route of ['/', '/ai/', '/longevity/']) {
    const page = await html(route);
    const priority = [...main(page).matchAll(/<img\b[^>]*fetchpriority="high"[^>]*>/g)];
    assert.equal(priority.length, 1, route);
    assert.equal(priority[0].index, main(page).indexOf('<img'), 'Prioritize only the hero');
    assert.doesNotMatch(page, /checkout\.stripe\.com|<form\b/i, route);
    if (route === '/longevity/') assert.doesNotMatch(page, /buy\.stripe\.com/i);
    const footer = anchors(page.match(/<footer\b[\s\S]*?<\/footer>/)?.[0] ?? '');
    for (const [role, account] of [['Personal', 'keegoid'], ['Business', 'keegoidllc']]) {
      const profile = footer.find(link => link.href === `https://github.com/${account}`);
      assert(profile?.label.includes(role) && profile.label.split(' ').includes(`@${account}`), `${route} ${role} GitHub profile`);
    }
  }
});

// Keep old bookmarks and terms working without advertising the personal assessment.
const personalPath = '/services/personal-ai-session/';
const serviceOrder = [
  '/services/guilt-free-it/',
  '/services/backups/',
  '/services/business-ai-assessment/',
  '/services/ai-for-quotes/',
  '/services/ai-implementation/',
];

test('Only the two fixed-price business sessions have direct payment shortcuts in English', async () => {
  const eligible = offers.filter(offer => offer.slug !== 'personal-ai-session');
  for (const route of ['/', '/ai/', '/pricing/']) {
    const doc = await html(route);
    const initial = eligible.map(offer => links[offer.slug].url);
    const stripe = anchors(doc).filter(a => a.href.includes('stripe.com'));
    assert.deepEqual(stripe.map(a => a.href).sort(), initial.sort(), route);
    const shortcuts = [...main(doc).matchAll(/<a\b[^>]*class="service-shortcut is-payment"[^>]*>[\s\S]*?<\/a>/g)];
    assert.equal(shortcuts.length, 2, route);
    for (const { slug, title, initial: price } of eligible) {
      const button = shortcuts.find(([tag]) => tag.includes('href="' + links[slug].url + '"'))?.[0];
      assert(button, route + ' missing ' + title);
      assert(text(button).includes(price), title + ' price on ' + route);
      assert(button.match(/aria-label="([^"]+)"/)?.[1].includes(title), title + ' accessible name on ' + route);
    }
    for (const [details] of main(doc).matchAll(/<details\b[\s\S]*?<\/details>/g)) {
      assert.doesNotMatch(details, /class="service-shortcut|buy\.stripe\.com/, route);
    }
    for (const path of [route, spanish[route]]) {
      const body = main(await html(path));
      assert.doesNotMatch(body, /\/personal-ai-session\/|\/evaluacion-ia-personal\//, path);
      assert.doesNotMatch(body, /<form\b/i, path);
      if (path === spanish[route]) {
        assert.doesNotMatch(body, /is-payment|stripe\.com/i, path);
        const actions = [...body.matchAll(/<a\b[^>]*class="service-shortcut"[^>]*>[\s\S]*?<\/a>/g)];
        assert(actions.length >= 3, path);
        for (const [tag] of actions) {
          const href = anchors(tag)[0].href;
          assert(href.startsWith('mailto:support@keegoid.com?'), path);
          assert.match(new URL(href).searchParams.get('subject') ?? '', /^\[ES\] .+/, path);
        }
      }
    }
  }
});

test('Computer care and backups precede the AI services on Pricing', async () => {
  const page = await html('/pricing/');
  const cards = [...page.matchAll(/<article class="service-card">[\s\S]*?<h3><a href="([^"]+)"/g)];
  assert.deepEqual(cards.map(match => match[1]), serviceOrder);
  // A missing front matter summary would turn into an automatic excerpt in Hugo.
  // Check the generated cards against the authored summaries on both build versions.
  const summaries = [...page.matchAll(/<article class="service-card">[\s\S]*?<p class="card-summary">([^<]*)<\/p>/g)];
  for (const [index, path] of serviceOrder.entries()) {
    const source = await readFile(resolve(root, 'content', path.slice(1, -1) + '.md'), 'utf8');
    const summary = source.match(/^summary = "(.+)"$/m)?.[1];
    assert(summary, path + ' needs an explicit summary');
    assert.equal(summaries[index]?.[1], summary, path);
  }
  assert.match(page, /<h3><a href="\/services\/guilt-free-it\/">Guilt-Free IT<\/a><\/h3>/);
});

test('Care and backups show monthly rates and the annual offer without a yearly total', async () => {
  for (const es of [false, true]) {
    const route = path => es ? spanish[path] : path;
    const pricing = main(await html(route('/pricing/')));
    const landing = main(await html(es ? '/es/guilt-free-it/' : '/guilt-free-it/'));
    const choices = anchors(landing.match(/<section class="wrap ai-tree care-choices"[\s\S]*?<\/section>/)[0]);
    const annual = es ? 'Plan anual · Paga 10 meses y recibe 12.' : 'Annual plan · Pay for 10 months, get 12.';
    for (const [slug, monthly] of [['guilt-free-it', ['$30', '$50']], ['backups', ['$10']]]) {
      const path = route('/services/' + slug + '/');
      const card = [...pricing.matchAll(/<article class="service-card">[\s\S]*?<\/article>/g)]
        .map(m => m[0]).find(block => anchors(block)[0].href === path);
      const choice = choices.find(a => a.href === path);
      assert(card && choice, path);
      for (const copy of [text(card), choice.label]) {
        assert.deepEqual(copy.match(/\$\d+/g), monthly, path);
        assert(copy.includes(annual), path);
      }
      const detail = main(await html(path));
      assert(text(detail).includes(annual), path);
      assert.doesNotMatch(text(detail), /\$(?:99|100|199|300|500)\b/, path);
      if (slug === 'guilt-free-it') {
        assert.match(text(card), es ? /Uso personal \$30\/mes Uso empresarial \$50\/mes/ : /Personal use \$30\/month Business use \$50\/month/);
        assert.match(text(card), es ? /Por computadora, más los impuestos/ : /Per computer, plus applicable sales tax/);
      } else {
        const rate = es ? '$10 al mes' : '$10/month';
        assert(text(card).includes(rate), path);
        assert(choice.label.includes(rate + (es ? ' por computadora' : ' per computer')), path);
        assert.equal(detail.match(/<p class="price">([^<]+)<\/p>/)?.[1], rate, path);
        assert.match(text(card), es ? /Backblaze cobra su suscripción aparte/ : /Backblaze bills separately/);
        assert(anchors(detail).some(a => a.href === 'https://www.backblaze.com/cloud-backup/pricing'));
      }
      const targets = anchors(card).map(a => a.href);
      const terms = slug === 'backups' ? path + '#access-and-cancellation' : route('/terms/guilt-free-it/');
      assert(targets.includes(terms), terms);
      assert(targets.some(url => url.startsWith('mailto:support@keegoid.com?subject=')), path);
      assert(targets.every(url => url === path || url === terms || url.startsWith('mailto:support@keegoid.com?')), path);
    }
  }
});

test('One-time sessions and custom projects keep their prices without a monthly unit', async () => {
  for (const en of ['/services/ai-for-quotes/', '/services/business-ai-assessment/', '/services/ai-implementation/']) {
    for (const path of [en, spanish[en]]) {
      const panel = main(await html(path)).match(/<aside class="price-panel"[\s\S]*?<\/aside>/)?.[0];
      assert.ok(panel, path);
      assert.doesNotMatch(text(panel), /\/month|\/mes|al mes|per month/i, path);
      if (en === '/services/ai-implementation/') {
        assert.equal(panel.match(/<p class="price">([^<]+)<\/p>/)?.[1], '$2,500–$5,000', path);
      }
    }
  }
});

test('Backup care prices exclude the client-owned license and checkout stays closed', async () => {
  const page = await html('/services/backups/');
  const copy = text(page);
  assert.match(copy, /\$10\/month per computer/);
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
  assert.doesNotMatch(page, /id="gfit-yearly"/);
  const fallback = text(page.split('id="gfit-fallback"')[1].split('class="gfit-total"')[0]);
  assert.match(fallback, /Personal use \$30\/month/);
  assert.match(fallback, /Business use \$50\/month/);
  assert.match(text(page), /Pay for 10 months, get 12/);
  assert.match(page, /data-amount="30" checked/);
  assert.match(page, /data-amount="50"/);
  assert.match(page, /USD, plus applicable sales tax/);
  assert.match(page, /mailto:support@keegoid\.com\?subject=Help%20with%20my%20Guilt-Free%20IT%20plan/);
  assert.equal([...page.matchAll(/<a class="button"/g)].length, 1);
  assert(!/buy\.stripe\.com|checkout\.stripe\.com|workers\.dev|<form\b/i.test(page));
  assert.match(page, /Your monthly maintenance update/);
});

test('Header and footer lead directly to the account page in both languages', async () => {
  for (const route of ['/', '/services/guilt-free-it/', '/account/', '/es/cuenta/', '/es/', '/es/servicios/soporte-informatico/']) {
    const page = await html(route);
    const es = route.startsWith('/es/');
    const header = page.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? '';
    const footer = page.match(/<footer\b[\s\S]*?<\/footer>/)?.[0] ?? '';
    const account = es ? '/es/cuenta/' : '/account/';
    const labels = part => anchors(part).filter(a => a.href === account).map(a => a.label);
    assert.deepEqual(labels(header), [es ? 'Cuenta' : 'Account'], route);
    assert.deepEqual(labels(footer), [es ? 'Facturación y pago automático' : 'Billing &amp; autopay'], route);
    const accountTag = header.match(new RegExp('<a\\b[^>]*href="' + account + '"[^>]*>'))?.[0] ?? '';
    assert.match(accountTag, /aria-label="[^"]*Guilt-Free IT[^"]*"/, route);
    assert.equal(accountTag.includes('aria-current="page"'), route === account);
    assert(anchors(header).some(a => a.href === (es ? '/es/#posts' : '/#posts')));
    assert(anchors(footer).some(a => a.href === (es ? '/es/condiciones/licencias/' : '/terms/licensing/')));
  }
});

test('Existing customers can reach the public Stripe sign-in page without starting checkout', async () => {
  const service = main(await html('/services/guilt-free-it/'));
  assert.match(text(service), /Existing customer\? Manage billing/);
  assert(anchors(service).some(a => a.href === '/account/' && a.label === 'Manage billing'));
  assert.match(service, /id="gfit-contact" href="mailto:support@keegoid\.com\?subject=Guilt-Free%20IT%20setup"/);

  const page = await html('/account/');
  const billing = main(page);
  assert.deepEqual(anchors(billing.match(/<a class="button"[^>]*>[\s\S]*?<\/a>/g).join(' ')).map(a => a.label),
    ['View computer care', 'Manage subscription ↗', 'Change autopay']);
  const logins = anchors(billing).filter(a => a.href.includes('stripe.com'));
  assert.equal(logins.length, 1);
  assert.match(logins[0].href, /^https:\/\/billing\.stripe\.com\/p\/login\/[A-Za-z0-9]+$/);
  assert.match(billing, /rel="noreferrer">Manage subscription/);
  assert.match(billing, /id="stop-renewal"/);
  assert.match(billing, /mailto:support@keegoid\.com\?subject=Stop%20Guilt-Free%20IT%20renewal/);
  assert.match(billing, /mailto:support@keegoid\.com\?subject=Help%20with%20my%20Guilt-Free%20IT%20plan/);
  assert.match(text(billing), /existing agreement still applies/);
  assert.doesNotMatch(page, /<script\b|<form\b|<input\b|<iframe\b|buy\.stripe\.com|checkout\.stripe\.com|\/p\/session|prefilled_email|workers\.dev/i);
  assert.match(page, /<meta name="robots" content="noindex, nofollow, noarchive">/);
  assert.match(page, /<meta name="referrer" content="no-referrer">/);
  assert.match(page, /rel="canonical" href="https:\/\/keegoid\.com\/account\/"/);
  assert(!(await readFile(resolve(output, 'en/sitemap.xml'), 'utf8')).includes('/account/'));

  const headers = await readFile(resolve(output, '_headers'), 'utf8');
  for (const path of ['/account', '/account/', '/es/cuenta', '/es/cuenta/']) {
    const block = headers.split(path + '\n')[1]?.split('\n/')[0] ?? '';
    assert.match(block, /Cache-Control: no-store, no-transform/);
    assert.match(block, /Referrer-Policy: no-referrer/);
    assert.match(block, /X-Robots-Tag: noindex/);
    assert.match(block, /X-Content-Type-Options: nosniff/);
    assert.match(block, /X-Frame-Options: DENY/);
  }
});

test('The account page links to computer care without embedding any records', async () => {
  const page = await html('/account/');
  const content = main(page);
  assert.match(content, /<h1>Guilt-Free IT account<\/h1>/);
  assert.match(text(content), /Use the email address on your Keegoid invoice to sign in/);
  assert.match(text(content), /enrolled devices and maintenance history/);
  assert.match(text(content), /Monthly reports appear here after review/);
  assert.deepEqual(anchors(content).filter(a => a.href.startsWith('/account/')), [
    { href: '/account/care', label: 'View computer care' },
    { href: '/account/autopay', label: 'Change autopay' },
  ]);
  assert.doesNotMatch(page, /\/api\/|data-(?:client|device|report)\b|account\/care\.js/);
});

test('Autopay is a separate preference for future invoices on eligible monthly plans', async () => {
  const billing = main(await html('/account/'));
  const options = anchors(billing).filter(a => a.href.includes('autopay'));
  assert.deepEqual(options, [{ href: '/account/autopay', label: 'Change autopay' }]);
  assert.match(billing, /<h2>Monthly autopay<\/h2>/);
  assert.match(text(billing), /On eligible plans/);
  assert.match(text(billing), /Changes apply only to future invoices/);
  assert.match(text(billing), /Turning off autopay keeps your plan active/);
});

// Hugo serves /account/. The linked Worker is deployed separately.
test('The deployed computer care link opens the sign-in page directly', {
  skip: process.env.KEEGOID_VERIFY_CARE !== '1',
}, async () => {
  const link = anchors(main(await html('/account/'))).find(a => a.label === 'View computer care');
  assert.equal(link?.href, '/account/care');
  const response = await fetch('https://keegoid.com' + link.href, {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Keegoid public route check)' },
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html\b/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const page = await response.text();
  assert.match(text(main(page)), /Billing email address/);
  assert.match(text(main(page)), /Send sign-in code/);
  assert.match(page, /src="\/account\/care\.js"/);
  assert(anchors(page).some(a => a.href === '/account/'), 'Return to account');
});

test('The deployed autopay link opens the sign-in page directly', {
  skip: process.env.KEEGOID_VERIFY_AUTOPAY !== '1',
}, async () => {
  const link = anchors(main(await html('/account/'))).find(a => a.label === 'Change autopay');
  assert.equal(link?.href, '/account/autopay');
  const response = await fetch('https://keegoid.com' + link.href, {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Keegoid public route check)' },
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html\b/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const page = await response.text();
  assert.match(text(main(page)), /Billing email address/);
  assert.match(text(main(page)), /Send sign-in code/);
  assert.match(page, /src="\/account\/autopay\.js"/);
  assert(anchors(page).some(a => a.href === '/account/'), 'Return to billing');
});

test('Guilt-Free IT explains renewal and cancellation before the contact button and in the terms', async () => {
  const page = main(await html('/services/guilt-free-it/'));
  const panel = page.match(/<div class="get-started">([\s\S]*?)<a class="button" id="gfit-contact"/)?.[1];
  assert(panel, 'Missing pricing disclosure before the contact button');
  const disclosure = text(panel);
  assert.match(disclosure, /renew automatically each month or year/);
  assert.match(disclosure, /Care continues through the paid period/);
  assert.match(disclosure, /don’t refund unused time unless required by law/);

  const terms = main(await html('/terms/guilt-free-it/'));
  const copy = text(terms);
  assert.match(copy, /Existing clients keep the terms they agreed to/);
  assert.match(copy, /Personal use costs \$30 per month or \$300 per year/);
  assert.match(copy, /Business use costs \$50 per month or \$500 per year/);
  assert.match(copy, /renews automatically at the same interval until you cancel/);
  assert.match(copy, /cancel automatic renewal at any time/);
  assert.match(terms, /mailto:support@keegoid\.com\?subject=Stop%20Guilt-Free%20IT%20renewal/);
  assert.match(copy, /continues through the end of the month or year you paid for/);
  assert.match(copy, /don’t issue partial refunds for unused time when you cancel/);
  assert.match(copy, /correct billing errors and honor all refunds required by law/);
  assert.doesNotMatch(text(page) + copy, /proportional refund|refund the unused portion|end service early/i);
});

const papers = {
  'daily': ['daily'],
  'front-desk': ['front-desk', 'front-desk-shop'],
  'show-sell': ['show-sell', 'show-sell-cooking'],
};
const spanish = {
  '/daily/': '/es/daily/',
  '/front-desk/': '/es/front-desk/',
  '/show-sell/': '/es/show-sell/',
  '/': '/es/',
  '/ai/': '/es/ia/',
  '/terms/licensing/': '/es/condiciones/licencias/',
  '/posts/try-a-passkey/': '/es/notas/prueba-una-clave-de-acceso/',
  '/posts/more-possible-together/': '/es/notas/por-que-cree-keegoid/',
  '/pricing/': '/es/precios/',
  '/services/business-ai-assessment/': '/es/servicios/evaluacion-ia-empresas/',
  '/services/ai-for-quotes/': '/es/servicios/ia-para-cotizaciones/',
  '/services/personal-ai-session/': '/es/servicios/evaluacion-ia-personal/',
  '/services/ai-implementation/': '/es/servicios/implementacion-ia/',
  '/services/guilt-free-it/': '/es/servicios/soporte-informatico/',
  '/services/backups/': '/es/servicios/copias-de-seguridad/',
  '/terms/': '/es/condiciones/',
  '/terms/ai-consulting/': '/es/condiciones/consultoria-ia/',
  '/terms/guilt-free-it/': '/es/condiciones/soporte-informatico/',
  '/longevity/': '/es/longevity/',
  '/language/': '/es/idiomas/',
  '/picks/': '/es/lo-que-uso/',
  '/we-the-shareholders/': '/es/nosotros-los-accionistas/',
  '/guilt-free-it/': '/es/guilt-free-it/',
  '/terms/longevity/': '/es/terms/longevity/',
};
for (const { routes } of await published()) spanish[routes.en] = routes.es;

// The private signup preview alone uses filenames outside the Hugo build.
function guideDestinations(home, page) {
  const links = [...main(page).matchAll(/<th class="systems-name"[^>]*>\s*<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
  assert.equal(links.length, 3, home);
  if (!links[0].endsWith('.html')) {
    assert.deepEqual(links, Object.keys(papers).map(key => home + key + '/'), home);
    return links;
  }
  const files = home === '/' ? ['index.html', 'front-desk.html', 'show-sell.html']
    : ['es.html', 'front-desk-es.html', 'show-sell-es.html'];
  const rooted = files.map(file => '/' + file);
  assert.deepEqual(links, page.includes('<body class="home">') ? files : rooted, home);
  return rooted;
}

// Sources are numbered by position. Adding or removing one without renumbering
// leaves a source nobody cites or a number with no source. A straight swap of
// two sources is not caught here.
test('We the Shareholders cites every source, in the same places in both languages', async () => {
  const route = '/we-the-shareholders/';
  const cited = {};
  for (const path of [route, spanish[route]]) {
    const page = main(await html(path));
    const sources = [...page.matchAll(/\sid="?source-([^"\s>]+)/g)].map(m => m[1]);
    cited[path] = [...page.matchAll(/href="?#source-([^"\s>]+)/g)].map(m => m[1]);
    assert(sources.length, path + ' lists no sources');
    assert.deepEqual(new Set(cited[path]), new Set(sources), path + ' citations do not match its source list');
  }
  assert.deepEqual(cited[spanish[route]], cited[route], 'The languages cite different sources');
});

test('Each guide has localized public downloads and a separate inquiry for the paid guide', async () => {
  for (const lang of ['en', 'es']) {
    const es = lang === 'es';
    const home = es ? '/es/' : '/';
    const destinations = guideDestinations(home, await html(home));
    for (const [slug, files] of Object.entries(papers)) {
      const path = home + slug + '/';
      const page = main(await html(path));
      const title = { daily: 'Keegoid Daily', 'front-desk': 'Keegoid Front Desk', 'show-sell': 'Keegoid Show & Sell' }[slug];
      assert.doesNotMatch(page, /stripe\.com|checkout\.html|\/Users\/|data-buy\b/i);
      assert.doesNotMatch(page.split('<section class="guide-next"')[0], /<form\b|<input\b|guide-notice/);
      if (slug === 'front-desk') {
        const resource = page.split('<section class="guide-next"')[0];
        assert.match(text(resource), es ? /Guilt-Free IT.*soporte informático de pago.*clienta ficticia/ : /Guilt-Free IT.*paid computer support.*fictional customer/);
        const options = anchors(resource).filter(a => a.href.endsWith('.pdf'));
        assert.deepEqual(options.map(a => a.label), es
          ? ['Nuestro negocio · Guilt-Free IT', 'Otro negocio · Zapatería en línea']
          : ['Our business · Guilt-Free IT', 'Another business · Online shoe store']);
        assert.deepEqual(anchors(resource).filter(a => !a.href.endsWith('.pdf')).map(a => a.href),
          [home + '#delegation', home + 'guilt-free-it/']);
      }
      const downloads = [...page.matchAll(/<a download href="([^"]+)"/g)].map(m => m[1]);
      assert.deepEqual(downloads, files.map(file => '/downloads/' + file + '-' + lang + '.pdf'), path);
      for (const file of downloads) {
        const pdf = await readFile(resolve(output, '.' + file));
        assert.equal(pdf.subarray(0, 5).toString(), '%PDF-', file);
        assert(pdf.includes('/AcroForm'), 'Expected a fillable worksheet ' + file);
      }
      const inquiry = new URL(page.match(/<a class="guide-inquiry" href="([^"]+)"/)?.[1]);
      assert.equal(inquiry.protocol, 'mailto:');
      assert.equal(inquiry.pathname, 'support@keegoid.com');
      const subject = inquiry.searchParams.get('subject');
      assert.equal(subject.startsWith('[ES] '), es);
      assert(subject.includes(title), path);
      assert.deepEqual(guideDestinations(home, await html(path)), destinations);
    }
  }
});

const guideOffers = [
  ['daily', 'Keegoid Daily', 99],
  ['front-desk', 'Keegoid Front Desk', 299],
  ['show-sell', 'Keegoid Show & Sell', 79],
];

test('Old catalogs redirect permanently to the localized Pricing page without moving service details', async () => {
  const redirects = (await readFile(resolve(output, '_redirects'), 'utf8')).split('\n');
  for (const [old, path, heading] of [
    ['/services', '/pricing/', 'Pricing'],
    ['/es/servicios', '/es/precios/', 'Precios'],
  ]) {
    for (const alias of [old, old + '/']) assert(redirects.includes(alias + ' ' + path + ' 301'), alias);
    assert(!redirects.some(line => line.startsWith(old + '/*')), old + ' still contains the individual services');
    assert(main(await html(path)).includes('<h1>' + heading + '</h1>'), path);
  }
});

test('Pricing puts the three guide prices, free downloads and notice links before care and consulting', async () => {
  for (const lang of ['en', 'es']) {
    const es = lang === 'es';
    const home = es ? '/es/' : '/';
    const path = es ? '/es/precios/' : '/pricing/';
    const pricing = main(await html(path));
    const guides = pricing.match(/<section class="price-group price-guides"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert(guides, path);
    const groups = ['pricing-guides', 'pricing-care', 'pricing-sessions'];
    assert.deepEqual([...pricing.matchAll(/<h2 id="(pricing-[^"]+)"/g)].map(m => m[1]), groups, path);
    const jumps = anchors(pricing).filter(a => a.href.startsWith('#pricing-'));
    assert.deepEqual(jumps.map(a => a.href), groups.map(id => '#' + id), path);
    assert.match(guides, /id="free-examples"/, 'Preserve bookmarks to the free resources');
    assert.doesNotMatch(guides, /stripe\.com|checkout|<form\b|data-buy\b/i, path);
    assert.match(text(guides), es ? /en desarrollo/i : /in development/i, path);
    assert.match(text(guides), es ? /inglés y español/i : /English and Spanish/i, path);
    const destinations = guideDestinations(home, await html(home));
    const rows = [...guides.matchAll(/<article class="guide-row"[^>]*>([\s\S]*?)<\/article>/g)];
    assert.equal(rows.length, guideOffers.length, path);
    for (const [i, [slug, title, price]] of guideOffers.entries()) {
      const row = rows[i][1];
      const name = row.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1];
      assert(name, slug);
      assert.deepEqual(anchors(name), [{ href: destinations[i], label: title.replace('&', '&amp;') }], slug);
      assert.deepEqual(text(row).match(/\$\d+/g), ['$' + price], slug);
      assert.match(text(row), es ? /pago único/i : /one-time payment/i, slug);
      const pdf = row.match(/<a\b[^>]*\sdownload\b[^>]*>[\s\S]*?<\/a>/)?.[0];
      const notice = row.match(/<a\b[^>]*class="guide-alert"[^>]*>[\s\S]*?<\/a>/)?.[0];
      assert(pdf && notice, slug);
      assert.match(text(pdf), es ? /gratis/i : /free/i, slug);
      assert.match(text(notice), es ? /avísame/i : /notify me/i, slug);
      assert.equal(anchors(pdf)[0].href, '/downloads/' + slug + '-' + lang + '.pdf');
      assert.equal(anchors(notice)[0].href, home + slug + '/#guide-offer');
    }
  }
});

test('Guide prices cover both editions and launch requests are separate from inquiries', async () => {
  for (const es of [false, true]) {
    for (const [slug, title, price] of guideOffers) {
      const path = (es ? '/es/' : '/') + slug + '/';
      const document = await html(path);
      const page = main(document);
      const offer = page.match(/<section class="guide-next" id="guide-offer"[^>]*>([\s\S]+?)<\/section>/)?.[1];
      assert(offer, path);
      const copy = text(offer);
      assert(copy.includes('$' + price + ' USD · ' + (es ? 'Pago único' : 'One-time payment')), path);
      assert(copy.includes(es ? 'inglés y español' : 'English and Spanish'), path);
      assert(copy.includes(es ? 'Guía de pago en desarrollo' : 'Paid guide in development'), path);
      assert(copy.includes(es ? 'Un solo correo' : 'One email'), path);
      assert(copy.includes(es ? 'Sin suscripción al boletín' : 'No newsletter signup'), path);
      assert(copy.includes(es ? 'Para cancelar el aviso' : 'To cancel the notice'), path);
      assert(copy.includes('support@keegoid.com'), path);
      assert.doesNotMatch(page.split('<section class="guide-next"')[0], /\$\d/);
      assert.equal((document.match(/<form\b/g) || []).length, 1, path);
      const form = offer.match(/<form id="guide-notice" method="post" action="\/api\/guide-notices"[^>]*>([\s\S]*?)<\/form>/)?.[1];
      assert(form, path);
      assert.equal((form.match(/<input\b/g) || []).length, 4, path);
      assert(form.includes(`type="hidden" name="guide" value="${slug}"`), path);
      assert(form.includes(`type="hidden" name="lang" value="${es ? 'es' : 'en'}"`), path);
      assert.match(form, /name="website" hidden tabindex="-1" autocomplete="off"/);
      assert(form.includes(`<label for="guide-email">${es ? 'Correo electrónico' : 'Email address'}</label>`), path);
      assert.match(form, /type="email" id="guide-email" name="email" autocomplete="email" maxlength="254" required aria-describedby="notice-terms"/);
      const button = form.match(/<button type="submit" class="guide-notice">([^<]+)<\/button>/)?.[1];
      assert.equal(button, es ? 'Avísame cuando esté disponible' : 'Let me know when it’s available', path);
      assert.match(offer, /id="guide-status" role="status"/);
      assert.match(document, /<script defer src="\/js\/guide-notice\.min\.[a-f0-9]+\.js" integrity="sha\d+-/);
      const actions = anchors(offer);
      assert.equal(actions.length, 1, path);
      const inquiry = new URL(actions[0].href);
      assert.equal(inquiry.searchParams.get('subject'), (es ? '[ES] Consulta sobre la guía de pago ' : 'Question about the ') + title + (es ? '' : ' paid guide'));
      assert(!inquiry.searchParams.has('body'), path);
    }
  }
});

test('The shared menu resolves each guide and destination from every bilingual page', async () => {
  const pairs = { ...spanish, '/account/': '/es/cuenta/' };
  for (const es of [false, true]) {
    const local = path => es ? pairs[path] : path;
    const home = local('/');
    const homepage = await html(home);
    const [daily, front, show] = guideDestinations(home, homepage);
    const groups = {
      living: [daily, local('/longevity/')],
      business: [front, home + '#delegation', show, local('/ai/')],
      help: [local('/guilt-free-it/'), local('/services/guilt-free-it/'), local('/services/backups/')],
      more: [home + '#overview', home + '#posts', local('/language/'), local('/picks/'), local('/we-the-shareholders/')],
    };
    const topics = [...groups.living, ...groups.business, ...groups.help, ...groups.more];
    const pricing = local('/pricing/');
    const account = local('/account/');
    for (const [enPath, esPath] of Object.entries(pairs)) {
      const [path, alternate] = es ? [esPath, enPath] : [enPath, esPath];
      const page = await html(path);
      const header = page.match(/<header class="site-top">[\s\S]*?<\/header>/)?.[0] ?? '';
      const links = anchors(header);
      const routes = links.map(a => a.href);
      const isPricing = a => a.href === pricing && a.label === (es ? 'Precios' : 'Pricing');
      assert(links.some(isPricing), path);
      const footer = page.match(/<footer class="site-bottom">[\s\S]*?<\/footer>/)?.[0] ?? '';
      assert(anchors(footer).some(isPricing), path + ' footer');
      assert.doesNotMatch(page, /href="\/(?:services|es\/servicios)\/?(?:[?#]|")/, path + ' uses the new URL directly');
      for (const [id, destinations] of Object.entries(groups)) {
        const group = header.split('id="menu-' + id + '"')[1]?.split('</details>')[0] ?? '';
        assert.deepEqual(anchors(group).map(a => a.href), destinations, path + ' ' + id);
      }
      assert(links.some(a => a.href === alternate && a.label === (es ? 'English' : 'Español')), path);
      const mail = routes.filter(href => href.startsWith('mailto:'));
      assert.equal(mail.length, 1, path);
      assert(mail[0].startsWith('mailto:support@keegoid.com'), path);
      assert.deepEqual(routes, [home, ...topics, mail[0], pricing, account, alternate], path);
      const current = anchors((header.match(/<a\b[^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>/g) ?? []).join(''));
      assert.deepEqual(current.map(a => a.href), [home, ...topics, pricing, account].filter(href => href === path), path);
    }
    for (const id of ['daily', 'front', 'care', 'overview', 'delegation', 'posts', 'more']) {
      assert(main(homepage).includes('id="' + id + '"'), home + '#' + id);
    }
    assert.doesNotMatch(main(homepage), /class="home-directory"/);
  }
});

test('All service menus keep the same order regardless of catalog promotions', async () => {
  for (const es of [false, true]) {
    const paths = es ? serviceOrder.map(path => spanish[path]) : serviceOrder;
    const personal = es ? spanish[personalPath] : personalPath;
    for (const path of [...paths, personal]) {
      const nav = main(await html(path)).match(/<nav class="service-nav"[\s\S]*?<\/nav>/)?.[0] ?? '';
      assert.deepEqual(anchors(nav).map(a => a.href), paths, path);
      assert.equal(nav.includes('href="' + path + '" aria-current="page"'), path !== personal, path);
    }
  }
});

test('Service benefits fill the column beside pricing and stack below it on phones', {
  skip: process.env.KEEGOID_VERIFY_LAYOUT !== '1',
}, async () => {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    const origin = 'https://keegoid.com';
    // Render the built HTML, fonts, CSS and calculator without network access.
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const file = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
      return route.fulfill({ path: resolve(output, '.' + file) });
    });
    for (const path of [...serviceOrder, personalPath].flatMap(en => [en, spanish[en]])) {
      await page.goto(origin + path);
      for (const width of [320, 390, 800, 801, 820, 1280]) {
        const context = path + ' at ' + width;
        await page.setViewportSize({ width, height: 900 });
        const layout = await page.evaluate(async () => {
          await document.fonts.ready;
          const box = selector => document.querySelector(selector)?.getBoundingClientRect().toJSON();
          return {
            intro: box('.hero-intro'), price: box('.price-panel'),
            benefits: box('.benefit-grid'), last: box('.benefit-grid > :last-child'),
            cycle: box('.care-cycle'), estimate: box('#gfit-estimate'),
            overflow: document.documentElement.scrollWidth > innerWidth,
          };
        });
        const { intro, price, benefits, last, cycle, estimate, overflow } = layout;
        assert(!overflow, context);
        if (cycle) {
          assert(estimate?.height > 0, context);
          assert(cycle.top >= price.bottom, context);
        }
        if (width <= 800) {
          assert(price.top >= intro.bottom && benefits.top >= (cycle ?? price).bottom, context);
        } else {
          assert(benefits.right <= price.left && benefits.top < price.bottom, context);
          // A large empty tail under the final benefit was most visible on Spanish IT.
          assert(price.bottom - last.bottom < 150, context);
          if (cycle) assert(cycle.top >= benefits.bottom, context);
        }
      }
      if (path === '/services/guilt-free-it/' || path === spanish['/services/guilt-free-it/']) {
        const es = path.startsWith('/es/');
        const preview = page.locator('.gfit-preview');
        await preview.locator('#gfit-computers').selectOption('3');
        await preview.locator('input[data-amount="50"]').check();
        assert.equal(await preview.locator('#gfit-monthly').innerText(), es ? '$150 / mes' : '$150 / month');
        const copy = await preview.innerText();
        assert.deepEqual(copy.match(/\$[\d,]+/g), ['$30', '$50', '$150'], path);
        assert.match(copy, es ? /Paga 10 meses y recibe 12/ : /Pay for 10 months, get 12/);
        const inquiry = new URL(await preview.locator('#gfit-contact').getAttribute('href'));
        assert.match(inquiry.searchParams.get('body'), es ? /Uso empresarial · 3 computadoras/ : /Business use · 3 computers/);
      }
    }
  } finally {
    await browser.close();
  }
});

test('All translations link both ways in HTML and both sitemaps', async () => {
  const origin = 'https://keegoid.com';
  const sitemap = file => readFile(resolve(output, file, 'sitemap.xml'), 'utf8');
  const index = await sitemap('.');
  const languages = [
    { tag: 'en-US', name: 'English', map: 'en' },
    { tag: 'es', name: 'Español', map: 'es' },
  ];
  for (const { tag, map } of languages) {
    assert(index.includes(`<loc>${origin}/${map}/sitemap.xml</loc>`));
    const xml = await sitemap(map);
    assert.doesNotMatch(xml, /href=""/);
    const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]).pathname);
    const expectedRoutes = map === 'en' ? Object.keys(spanish) : Object.values(spanish);
    assert.deepEqual(listed.sort(), expectedRoutes.sort(), 'Every indexable page needs a translation in ' + map);
    for (const [en, es] of Object.entries(spanish)) {
      const routes = { en, es };
      const path = routes[map];
      const page = await html(path);
      assert(page.includes(`<html lang="${tag}">`), path);
      assert(page.includes(`<link rel="canonical" href="${origin}${path}">`), path);
      const entry = xml.split('<url>').find(block => block.includes(`<loc>${origin}${path}</loc>`));
      assert(entry, path);
      for (const lang of languages) {
        const alternate = routes[lang.map];
        const expected = `rel="alternate" hreflang="${lang.tag}" href="${origin}${alternate}"`;
        assert(page.includes(expected), path);
        assert(entry.replace(/\s+/g, ' ').includes(expected), path);
        if (tag !== lang.tag) assert(anchors(page).some(a => a.href === alternate && a.label === lang.name), path);
      }
      assert.doesNotMatch(page, /href=""|\/Users\/|file:\/\/|member\.md|full-issue\.md/i, path);
      if (en.endsWith('/longevity/')) assert.doesNotMatch(page, /buy\.stripe\.com|checkout\.stripe\.com|<form\b|\$\d/i);
    }
  }
});

test('Both account pages stay private and share one public login and two exact Worker routes', async () => {
  const redirects = (await readFile(resolve(output, '_redirects'), 'utf8')).split('\n');
  for (const alias of ['/es/account', '/es/account/']) assert(redirects.includes(alias + ' /es/cuenta/ 301'));
  const login = anchors(main(await html('/account/'))).find(a => a.href.startsWith('https://billing.stripe.com/'));
  for (const path of ['/account/', '/es/cuenta/']) {
    const es = path.startsWith('/es/');
    const page = await html(path);
    const content = main(page);
    assert.equal(page.match(/rel="canonical"/g)?.length, 1);
    assert(page.includes('rel="canonical" href="https://keegoid.com' + path + '"'));
    assert(page.includes('hreflang="en-US" href="https://keegoid.com/account/"'));
    assert(page.includes('hreflang="es" href="https://keegoid.com/es/cuenta/"'));
    assert.match(page, /name="robots" content="noindex, nofollow, noarchive"/);
    assert.match(page, /name="referrer" content="no-referrer"/);
    assert.doesNotMatch(page, /<script\b|<form\b|<input\b|<iframe\b|buy\.stripe\.com|checkout\.stripe\.com|\/p\/session|prefilled_email|workers\.dev|\/api\/|data-(?:client|device|report)\b/i);
    const urls = anchors(content).map(a => a.href);
    assert.deepEqual(urls.filter(url => url.includes('stripe.com')), [login.href]);
    assert.deepEqual(urls.filter(url => url.startsWith('/account/')), ['care', 'autopay'].map(route => '/account/' + route + (es ? '#es' : '')));
    const plan = es ? spanish['/services/guilt-free-it/'] : '/services/guilt-free-it/';
    assert(urls.includes(plan));
    assert(anchors(main(await html(plan))).some(a => a.href === path));
    if (es) {
      assert.match(content, /<h1>Cuenta de Guilt-Free IT<\/h1>/);
      assert.match(text(content), /Desactivarlo no cancela tu plan/);
      const subjects = urls.filter(url => url.startsWith('mailto:')).map(url => new URL(url).searchParams.get('subject'));
      assert.equal(subjects.length, 3);
      assert(subjects.every(subject => subject.startsWith('[ES] ')));
      assert(subjects.some(subject => subject.includes('Cancelar la renovación')));
    }
  }
});

test('Both languages preserve the licensing date, MIT license and earlier permissions link', async () => {
  const path = '/terms/licensing/';
  const en = main(await html(path));
  const es = main(await html(spanish[path]));
  assert.match(text(en), /October 12, 2026/);
  assert.match(text(es), /12 de octubre de 2026/);
  const sources = article => anchors(article).map(link => link.href).filter(href => href.startsWith('https://github.com/'));
  assert.equal(sources(en).length, 2);
  assert.deepEqual(sources(es), sources(en));
  for (const article of [en, es]) assert.match(text(article), /MIT/);
});

test('Spanish Posts and the IT tip open published Spanish posts and return to the correct homepage', async () => {
  const home = main(await html('/es/'));
  const section = home.split('id="posts"')[1]?.split('</section>')[0];
  assert(section, "Missing /es/#posts");
  const posts = anchors(section).map(link => link.href);
  const tip = '/es/notas/prueba-una-clave-de-acceso/';
  assert(posts.includes(tip));
  assert(posts.includes('/es/notas/por-que-cree-keegoid/'));
  assert(anchors(main(await html('/es/servicios/soporte-informatico/'))).some(link => link.href === tip));
  for (const post of posts.filter(href => !href.includes('#posts'))) {
    assert(post.startsWith('/es/notas/'), post);
    const article = main(await html(post));
    assert(anchors(article).some(link => link.href === '/es/#posts'), post);
    assert.match(text(article), /Publicado el/);
  }
});

test('Spanish home and Pricing lead the services with computer care, AI with Quotes, preserving local links and fragments', async () => {
  const previewFiles = guideDestinations('/es/', await html('/es/')).filter(href => href.endsWith('.html'));
  for (const path of Object.values(spanish)) {
    const page = await html(path);
    assert.doesNotMatch(page, /buy\.stripe\.com|checkout\.stripe\.com/i, path);
    const guide = Object.keys(papers).some(slug => path === '/es/' + slug + '/');
    assert.equal((page.match(/<form\b/g) || []).length, guide ? 1 : 0, path);
    for (const { href } of anchors(page.replace(/<main\b[\s\S]*?<\/main>/, ''))) {
      if (href.startsWith('mailto:')) assert.match(new URL(href).searchParams.get('subject') ?? '', /^\[ES\] .+/, path);
    }
    const destinations = anchors(main(page)).map(a => a.href.split('#')[0]);
    for (const href of destinations) assert(!Object.hasOwn(spanish, href), path + ' should link to ' + spanish[href]);
    if (['/es/', '/es/ia/', '/es/precios/'].includes(path)) {
      const first = destinations.find(href => href.startsWith('/es/servicios/'));
      const expected = path === '/es/ia/' ? '/services/ai-for-quotes/' : '/services/guilt-free-it/';
      assert.equal(first, spanish[expected], path);
    }
    for (const { href } of anchors(page)) {
      if (!href.startsWith('/') && !href.startsWith('#')) continue;
      // The three private preview files live outside the Hugo output.
      if (previewFiles.includes(href)) continue;
      // Static PDF destinations are verified against the actual files above.
      if (Object.values(papers).flat().some(name => href === '/downloads/' + name + '-es.pdf')) continue;
      const [route, id] = href.split('#');
      const target = route ? await html(route) : page;
      // A shared time opens the film player instead of a section.
      const section = /^t=\d+(?:\.\d+)?$/.test(id) ? 'film' : id;
      if (section) assert(target.includes(`id="${decodeURIComponent(section)}"`), `${path} → ${href}`);
    }
  }
});

test('AI guide connects the two eligible sessions to the optional workflow service in each language', async () => {
  for (const es of [false, true]) {
    const route = path => es ? spanish[path] : path;
    const page = main(await html(route('/ai/')));
    const tree = page.match(/<section class="wrap ai-tree"[\s\S]*?<\/section>/)?.[0] ?? '';
    const options = anchors(tree).filter(link => link.href.startsWith(es ? '/es/servicios/' : '/services/') && !link.href.includes('#'));
    const paths = ['ai-for-quotes', 'business-ai-assessment', 'ai-implementation']
      .map(slug => route('/services/' + slug + '/'));
    assert.deepEqual(options.map(link => link.href), paths, 'The first two branches join at training');
    for (const [index, price] of ['$125', '$250', '$2,500–$5,000'].entries()) {
      assert(tree.includes(`aria-labelledby="choice-${index} price-${index}"`), paths[index]);
      assert(tree.includes(`id="choice-${index}"`) && tree.includes(`id="price-${index}"`), paths[index]);
      assert(options[index].label.includes(price), paths[index]);
      assert(!options[index].label.includes('$500'), paths[index]);
    }
    assert.equal(tree.match(/<svg\b[^>]*class="diagram-icon"[^>]*aria-hidden="true"/g)?.length, paths.length);
    const training = tree.split('class="ai-training"')[1]?.split('class="assist"')[0] ?? '';
    assert.match(text(training), es ? /Opcional.*capacitación.*\$500.*un flujo de trabajo/ : /Optional.*Training.*\$500.*one workflow/);
    assert.deepEqual(anchors(training).map(link => link.href), paths.slice(0, 2).map(path => path + '#optional-implementation'));
    for (const path of paths.slice(0, 2)) assert((await html(path)).includes('id="optional-implementation"'), path);
    assert.match(text(tree), es ? /USD.*impuestos aplicables/ : /USD.*applicable tax/);
  }
});

function checkDiagram(path, fragment, steps) {
  const items = [...fragment.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)];
  assert.equal(items.length, steps.length, path);
  assert.doesNotMatch(fragment, /<svg\b(?![^>]*aria-hidden="true")/, path);
  for (const [i, [, item]] of items.entries()) {
    assert.match(text(item).replaceAll('&amp;', '&'), steps[i], path);
    assert.match(item, /<svg\b[^>]*class="(?:diagram|care)-icon"/, path);
  }
}

for (const [slug, en, es] of [
  ['ai-for-quotes',
    [/Paste a request.*Paint two rooms/i, /AI spots gaps.*Ceilings too/i, /Set your price.*Confirm scope and cost/i, /Review & send.*AI drafts your quote/i],
    [/Pega la solicitud.*Pintar dos cuartos/i, /La IA pregunta.*Y los techos/i, /Fija el precio.*Confirma qué incluye/i, /Revisa y envía.*La IA redacta la cotización/i]],
  ['business-ai-assessment',
    [/task.*weekly report/i, /draft.*dates/i, /time.*review/i, /plan.*worth/i],
    [/tarea.*informe semanal/i, /IA.*fechas/i, /tiempos.*revisión/i, /plan.*vale la pena/i]],
  ['ai-implementation',
    [/email.*quote/i, /AI.*details/i, /record.*lead.*CRM/i, /team.*sales/i],
    [/correo.*cotiza/i, /IA.*detalles/i, /CRM.*solicitud/i, /equipo.*ventas/i]],
  ['backups',
    [/files.*protect/i, /Backblaze.*copy/i, /Keegoid.*backups/i, /restore.*test file/i],
    [/archivos.*proteger/i, /Backblaze.*copia/i, /Keegoid.*falla/i, /prueba.*archivo/i]],
]) {
  test(`${slug} shows its four steps between the headline and introduction in both languages`, async () => {
    const route = `/services/${slug}/`;
    for (const [path, steps] of [[route, en], [spanish[route], es]]) {
      const page = main(await html(path));
      const lists = [...page.matchAll(/<ol\b[^>]*class="service-steps"[^>]*>[\s\S]*?<\/ol>/g)];
      assert.equal(lists.length, 1, path);
      const [list] = lists;
      assert(list[0].includes(`data-service="${slug}"`), path);
      assert(page.includes('</h1>') && page.indexOf('</h1>') < list.index, path);
      assert(list.index + list[0].length < page.indexOf('class="hero-intro"'), path);
      checkDiagram(path, list[0], steps);
    }
  });
}

test('Monthly care and recovery options stay on their own service pages in both languages', async () => {
  for (const es of [false, true]) {
    const route = slug => es ? spanish[`/services/${slug}/`] : `/services/${slug}/`;
    const care = main(await html(route('guilt-free-it')));
    const backups = main(await html(route('backups')));
    assert.doesNotMatch(care, /class="(?:service-steps|recovery-options)"/);
    assert.doesNotMatch(backups, /class="care-cycle"/);
    const cycle = care.match(/<section class="care-cycle"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.match(text(cycle), es ? /Cada mes/i : /Every month/i);
    checkDiagram(route('guilt-free-it'), cycle, es
      ? [/Revisión.*problemas/i, /Mantenimiento.*actualizaciones/i, /Soporte.*permiso/i, /Informe.*correo/i]
      : [/Monitor.*computer/i, /Maintain.*updates/i, /Support.*permission/i, /Report.*email/i]);

    const options = backups.match(/<dl class="recovery-options"[\s\S]*?<\/dl>/)?.[0] ?? '';
    const items = [...options.matchAll(/<dt>([\s\S]*?)<\/dd>/g)].map(match => match[1]);
    assert.equal(items.length, 2);
    for (const item of items) assert.match(item, /<svg\b[^>]*aria-hidden="true"/);
    assert.match(text(items[0]), es ? /Archivos y fotos.*reinstalan aparte/i : /Files and photos.*reinstall/i);
    assert.match(text(items[1]), es ? /Sistema completo.*Windows.*cotiza aparte/i : /Full system.*Windows.*quoted separately/i);
  }
});

test('Business assessments, quote preparation and custom projects stay distinct in both languages', async () => {
  for (const [es, assessment, quoting, project] of [
    [false, 'Business AI Assessment', 'AI for Quotes', 'Custom AI Projects'],
    [true, 'Evaluación de IA para empresas', 'IA para cotizaciones', 'Proyectos de IA a medida'],
  ]) {
    const route = path => es ? spanish[path] : path;
    const businessPath = route('/services/business-ai-assessment/');
    const quotePath = route('/services/ai-for-quotes/');
    const projectPath = route('/services/ai-implementation/');
    const business = main(await html(businessPath));
    const quote = main(await html(quotePath));
    const build = main(await html(projectPath));
    const guide = main(await html(route('/ai/')));
    const catalog = main(await html(route('/pricing/')));
    const terms = main(await html(route('/terms/ai-consulting/')));
    const services = [
      [businessPath, assessment, business, es ? 'IA para empresas' : assessment],
      [quotePath, quoting, quote],
      [projectPath, project, build],
    ];
    for (const [path, label, detail, shortLabel = label] of services) {
      assert(detail.includes('<p class="service-name">' + label + '</p>'), path);
      for (const section of [guide, catalog]) {
        assert(anchors(section).some(a => a.href === path && a.label.includes(label)), path);
      }
      for (const page of [business, quote, build]) {
        const nav = page.match(/<nav class="service-nav"[\s\S]*?<\/nav>/)?.[0] ?? '';
        assert(anchors(nav).some(a => a.href === path && a.label === shortLabel), path);
      }
    }
    const home = main(await html(route('/')));
    const more = home.match(/<section[^>]*id="more"[\s\S]*?<\/section>/)?.[0] ?? '';
    const options = anchors(more).filter(a => a.href.startsWith(es ? '/es/servicios/' : '/services/'));
    assert.deepEqual(options.map(a => a.href), [quotePath, businessPath, projectPath]);
    assert(anchors(more).some(a => a.href === route('/ai/')), 'Keep the AI comparison accessible');
    assert(options[0].label.includes(quoting));
    for (const [slug, path, detail] of [['business-ai-assessment', businessPath, business], ['ai-for-quotes', quotePath, quote]]) {
      const { initial, minutes } = offers.find(offer => offer.slug === slug);
      const section = terms.split('id="' + slug + '"')[1]?.split('<h2')[0] ?? '';
      const choice = anchors(guide).find(a => a.href === path)?.label ?? '';
      assert(section.includes(initial) && anchors(section).some(a => a.href === path), path);
      assert(choice.includes(initial), path);
      for (const [source, copy] of [['page', text(detail)], ['guide', choice], ['terms', text(section)]]) {
        const durations = [...copy.matchAll(/\b(45|90)[ -](?:minutes?|minutos)\b/gi)].map(match => Number(match[1]));
        assert.deepEqual([...new Set(durations)], [minutes], `${path} ${source} session length`);
      }
    }
    const headline = page => text(page.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '');
    assert(headline(business) && headline(quote));
    assert.notEqual(headline(business), headline(quote));
    assert(!text(quote).includes('$250') && !text(business).includes('$125'));
    assert.match(text(business), es ? /plan breve/i : /short plan/i);
    const setupTerms = terms.split('id="ai-for-quotes"')[1].split('<h2')[0];
    for (const copy of [text(quote), text(setupTerms)]) {
      assert.match(copy, es ? /un tipo de trabajo/i : /one (type|kind) of job/i);
      assert.match(copy, es ? /lista/i : /checklist/i);
      assert.match(copy, es ? /instrucciones/i : /instructions/i);
      assert.match(copy, es ? /segunda|otra solicitud/i : /second|different request/i);
      assert.match(copy, es ? /no accede a tu correo/i : /no access to your inbox|does not connect to your inbox/i);
    }
    assert.match(text(quote), es ? /hoja de cálculo/i : /spreadsheet/i);
    assert.doesNotMatch(text(quote), /evaluación inicial|initial assessment/i);
    assert.match(text(quote), es ? /plantilla reutilizable/i : /reusable quote template/i);
    assert.match(text(quote), es ? /instrucciones de seguimiento/i : /follow-up instructions/i);
    assert.match(text(quote), es ? /Tú fijas el precio|Tú decides el precio/ : /You set the price/);
    assert.match(text(quote), es ? /\[tu precio\]/ : /\[your price\]/);
    assert.doesNotMatch(build, /buy\.stripe\.com/);
    assert.match(text(build), /\$2,500–\$5,000/);
    if (!es) {
      assert.doesNotMatch(text(quote), /Business AI Assessment — Initial/);
      for (const page of [business, quote]) assert.match(text(page), /Business AI — Workflow Implementation &amp; Training/);
    }
  }
});

test('Spanish service terms preserve the cancellation, refund and renewal conditions', async () => {
  const ai = text(main(await html(spanish['/terms/ai-consulting/'])));
  const care = text(main(await html(spanish['/terms/guilt-free-it/'])));
  for (const copy of [ai, care]) assert.match(copy, /condiciones originales en inglés.*facturación pueden aparecer en inglés/);
  assert.match(ai, /Si cancelas antes de que comience.*reembolso completo/);
  assert.match(ai, /Si Keegoid cancela y no aceptas otro horario.*devolveremos el pago/);
  assert.match(ai, /oferta anterior.*se mantienen el alcance y las condiciones/);
  assert.match(care, /se renueva automáticamente.*hasta que lo canceles/);
  assert.match(care, /cancelar la renovación automática en cualquier momento.*antes del próximo cobro/);
  assert.match(care, /\$30 al mes o \$300 al año/);
  assert.match(care, /\$50 al mes o \$500 al año/);
  assert.match(care, /continúa hasta el final del mes o del año que pagaste/);
  assert.match(care, /no ofrecemos reembolsos parciales.*reembolsos que exige la ley/i);
  const panel = main(await html(spanish['/services/guilt-free-it/'])).split('id="gfit-contact"')[0];
  assert.match(text(panel), /se renuevan automáticamente.*cancelar en cualquier momento.*período pagado.*No reembolsamos.*exige la ley/);
});

test('Spanish inquiries distinguish quote preparation from general business tasks before payment', async () => {
  for (const path of ['/services/ai-for-quotes/', '/services/business-ai-assessment/']) {
    const page = main(await html(spanish[path]));
    const quoting = path === '/services/ai-for-quotes/';
    if (quoting) assert.equal([...page.matchAll(/<blockquote lang="en">/g)].length, 2);
    assert.match(text(page), /sin incluir datos de clientes/);
    const buttons = [...page.matchAll(/<a class="button" href="([^"]+)"/g)];
    assert.equal(buttons.length, 2, path);
    for (const [, href] of buttons) {
      const params = new URL(href.replaceAll('&amp;', '&')).searchParams;
      assert.match(params.get('subject'), quoting ? /^\[ES\] IA para cotizaciones.*45 minutos$/ : /^\[ES\] Evaluación de IA para empresas.*90 minutos$/);
      const prompt = params.get('body');
      assert.match(prompt, /tarea.*veces por semana.*prefiero hablar.*antes de pagar/s);
      assert.equal(/cotiza/i.test(prompt), quoting, path);
    }
  }
});

test('Spanish services show the same prices, disclose live English and collect inquiries before payment', async () => {
  const prices = block => new Set(text(block).match(/\$\d+(?:,\d{3})*/g));
  const termsLink = block => block.match(/<a class="terms-link" href="([^"]+)"/)?.[1];
  const cards = async route => [...main(await html(route)).matchAll(/<article class="service-card">[\s\S]*?<\/article>/g)]
    .map(([card]) => [anchors(card)[0].href, prices(card)]);
  const esCards = new Map(await cards('/es/precios/'));
  const enCards = await cards('/pricing/');
  assert.deepEqual([...esCards.keys()], [
    '/services/guilt-free-it/', '/services/backups/',
    '/services/ai-for-quotes/', '/services/business-ai-assessment/', '/services/ai-implementation/',
  ].map(en => spanish[en]));
  // The personal session stays translated for existing links, outside both catalogs.
  const personalPanel = main(await html(personalPath)).match(/<aside class="price-panel"[\s\S]*?<\/aside>/)?.[0];
  for (const [en, amounts] of [...enCards, [personalPath, prices(personalPanel)]]) {
    const path = spanish[en];
    const service = main(await html(path));
    if (en !== personalPath) assert.deepEqual(esCards.get(path), amounts, path);
    const panel = service.match(/<aside class="price-panel[\s\S]*?<\/aside>/)?.[0];
    assert(panel, path);
    assert.deepEqual(prices(panel), amounts, path);
    assert.match(text(panel), /inglés/i, path);
    const buttons = [...service.matchAll(/<a class="button"[^>]*href="([^"]+)"/g)];
    assert(buttons.length, path);
    for (const [, href] of buttons) {
      assert(href.startsWith('mailto:support@keegoid.com?'), path);
      assert.match(new URL(href).searchParams.get('subject') ?? '', /^\[ES\] .+/, path);
    }
    const [terms, anchor] = termsLink(main(await html(en))).split('#');
    assert.equal(termsLink(panel), spanish[terms] + (anchor ? '#' + anchor : ''), path);
  }
  for (const en of ['/terms/ai-consulting/', '/terms/guilt-free-it/']) {
    assert.deepEqual(prices(main(await html(spanish[en]))), prices(main(await html(en))), en);
  }
});

test('Spanish readers get the same free offer with English email and localized disclosures', async () => {
  const series = await html('/es/longevity/');
  const terms = await html('/es/terms/longevity/');
  const signup = 'https://longevityreconsidered.substack.com/subscribe';
  const privacy = '/es/terms/longevity/';
  const cortos = (await published('daily')).map(film => film.routes.es);
  const links = anchors(main(series)).map(a => a.href);
  const quote = links.find(href => href.includes('#t='));
  assert(cortos.includes(quote?.split('#')[0]), 'The hosts’ exchange links to a published film');
  assert.deepEqual(links, [signup, privacy, ...cortos, quote, signup, privacy]);
  assert.match(series, /property="og:description"[^>]*boletín en inglés/);
  assert.match(series, /alt="Dibujo a lápiz del lago Crescent/);
  assert.match(text(main(series)), /Suscríbete gratis en Substack/);
  assert.match(text(main(series)), /personajes de ficción.*inteligencia artificial.*profesional de la salud/);
  for (const page of [series, terms]) {
    assert.match(text(main(page)), /idioma predeterminado del boletín es el inglés/);
    assert.match(text(main(page)), /tres primeras entregas.*seguirán siendo gratuitas/);
    assert.doesNotMatch(page, /Skip to content|Projects on GitHub|All scope|Computer help|href="\/es\/terms\/"/);
  }
  assert.match(text(main(terms)), /suscripción es gratuita.*nunca se convertirá en una de pago/);
  assert.match(text(main(terms)), /corrección con fecha/);
  assert.match(text(main(terms)), /No usamos tu actividad de lectura para deducir/);
  const termsLinks = anchors(main(terms)).map(a => a.href);
  for (const href of ['/es/longevity/', '#privacy', 'mailto:support@keegoid.com', 'https://substack.com/tos', 'https://substack.com/privacy']) {
    assert(termsLinks.includes(href), href);
  }
});

test('Guilt-Free IT puts its two services and account ahead of the localized Front Desk demo', async () => {
  for (const [path, plan, backups, account] of [
    ['/guilt-free-it/', '/services/guilt-free-it/', '/services/backups/', '/account/'],
    ['/es/guilt-free-it/', '/es/servicios/soporte-informatico/', '/es/servicios/copias-de-seguridad/', '/es/cuenta/'],
  ]) {
    const page = main(await html(path));
    const links = anchors(page).map(a => a.href);
    for (const href of [plan, backups, account]) assert(links.includes(href), `${path} → ${href}`);
    assert(links.indexOf(plan) < links.indexOf(backups), `${path} puts the plan first`);
    assert.equal((page.match(/class="choice"/g) || []).length, 2, `${path} shows one card per service`);
    assert.match(text(page), /Guilt-Free IT/, path);
    assert.match(page, /class="care-cycle"[\s\S]*class="[^"]*care-demo/, path);
    const es = path.startsWith('/es/');
    const demo = page.match(/<section class="wrap care-demo"[\s\S]*?<\/section>/)?.[0];
    assert(demo, path);
    const target = es ? '/es/#delegation' : '/#delegation';
    assert.match(text(demo), /Front Desk/, path);
    assert.match(text(demo), es ? /simula/i : /simulat/i, path);
    assert.match(text(demo), es ? /panadería/i : /bakery/i, path);
    assert.match(text(demo), /5:30/, path);
    assert.deepEqual(anchors(demo).map(a => a.href), [target], path);
    assert(links.indexOf(account) < links.indexOf(target), path);
    assert.match(text(page), /\$30/, path);
    assert.match(text(page), /\$50/, path);
    assert.doesNotMatch(page, /buy\.stripe\.com|checkout\.stripe\.com|<form\b/i, path);
  }
});

test('The Language page has Hiligaynon, Mandarin and Spanish sections and the old Hiligaynon path redirects', async () => {
  for (const path of ['/language/', '/es/idiomas/']) {
    const page = main(await html(path));
    assert.match(page, /<h2 id="hiligaynon"/, path);
    assert.match(page, /<h2 id="mandarin"/, path);
    assert.match(page, /<h2 id="spanish"/, path);
  }
  const expected = {
    '/language/': ['https://en.wikipedia.org/wiki/Comprehensible_input', 'https://en.wikipedia.org/wiki/Iloilo', '/longevity/'],
    '/es/idiomas/': ['https://es.wikipedia.org/wiki/Hip%C3%B3tesis_de_entrada', 'https://es.wikipedia.org/wiki/Provincia_de_Ilo%C3%ADlo', '/es/longevity/'],
  };
  for (const [path, hrefs] of Object.entries(expected)) {
    const page = main(await html(path));
    const links = anchors(page).map(a => a.href);
    for (const href of hrefs) assert(links.includes(href), `${path} links ${href}`);
    assert.match(page, /<div class="beside">[\s\S]*?<figure class="beside-art">\s*<img[^>]*alt="[^"]*Esplanade/, `${path} shows the Iloilo drawing beside the text`);
  }
  const redirects = await readFile(new URL('../static/_redirects', import.meta.url), 'utf8');
  assert.match(redirects, /^\/hiligaynon\/ \/language\/ 301$/m);
  assert.match(redirects, /^\/es\/hiligaynon\/ \/es\/idiomas\/ 301$/m);
});

test('language pages link to each language section from the intro and from its heading', async () => {
  for (const path of ['/language/', '/es/idiomas/']) {
    const page = main(await html(path));
    const nav = page.match(/<nav class="jump-links"[^>]*>([\s\S]*?)<\/nav>/);
    assert(nav, `${path} has jump links`);
    assert.deepEqual([...nav[1].matchAll(/href="#([a-z]+)"/g)].map(m => m[1]), ['hiligaynon', 'mandarin', 'spanish'], `${path} jump links in order`);
    for (const id of ['hiligaynon', 'mandarin', 'spanish']) {
      assert.match(page, new RegExp(`<h2 id="${id}"><a class="heading-link" href="#${id}">`), `${path} ${id} heading links to itself`);
    }
  }
});

test('Homepage and inner pages share localized menu controls and topic labels', async () => {
  for (const [path, es] of [['/', false], ['/es/', true], ['/ai/', false], ['/es/ia/', true]]) {
    const page = await html(path);
    const header = page.match(/<header class="site-top">[\s\S]*?<\/header>/)?.[0] ?? '';
    assert.match(header, /id="site-menu"/, path);
    const controls = [...header.matchAll(/<(summary|button)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(m => text(m[2]));
    const menu = es ? 'Menú' : 'Menu';
    assert(controls.includes(menu), path + ' ' + menu);
    assert.deepEqual(controls.filter(label => label !== menu), es
      ? ['Longevidad', 'Para tu negocio', 'Soporte informático', 'Más']
      : ['Longevity', 'For business', 'Computer help', 'More'], path);
    const labels = anchors(header).map(a => a.label);
    for (const label of [
      'Keegoid Daily', 'Longevity, Reconsidered', 'Keegoid Front Desk', 'Keegoid Show &amp; Sell', 'Blog',
      ...(es ? ['Prueba Front Desk en Guilt-Free IT', 'Compara el soporte informático', 'Copias de seguridad', 'Compara las cinco opciones',
        'Consultoría de IA', 'Precios', 'Clases de idiomas', 'Lo que uso']
        : ['Try Front Desk at Guilt-Free IT', 'Compare computer help', 'Managed computer backups', 'Compare all five offerings',
          'AI consulting', 'Pricing', 'Language lessons', 'What I use']),
    ]) assert(labels.some(value => value.startsWith(label)), path + ' ' + label);
    if (path === '/' || path === '/es/') {
      assert.match(page, /<h2 id="posts-heading">Blog<\/h2>/, path + ' posts section is headed Blog');
    }
  }
});

const LESSONS = [1, 2, 3, 4, 5, 6, 7, 8];
for (const [lang, name, drawing] of [['hiligaynon', 'Hiligaynon', 'Esplanade'], ['mandarin', 'Mandarin', 'Bund'], ['spanish', 'Spanish', 'Bellas Artes']]) {
  test(`The ${name} lessons are linked from the Language page and their audio is present`, async () => {
    for (const path of ['/language/', '/es/idiomas/']) {
      const page = await html(path);
      const links = anchors(main(page)).map(a => a.href);
      for (const n of LESSONS) assert(links.includes(`/language/${lang}/lesson-${n}/`), `${path} → ${lang} lesson ${n}`);
      const tree = [...page.matchAll(/<nav class="lesson-tree"[\s\S]*?<\/nav>/g)].map(m => m[0]).find(t => t.includes(`/language/${lang}/`)) ?? '';
      assert.equal((tree.match(new RegExp(`<a class="lesson" href="/language/${lang}/lesson-\\d/"`, 'g')) || []).length, 8, `${path} draws eight ${lang} lesson branches`);
      assert.equal((tree.match(/<div class="lesson-branches">/g) || []).length, 2, `${path} sets the ${lang} lessons in two rows of four`);
      assert.equal((tree.match(/<svg class="diagram-icon"/g) || []).length, 8, `${path} gives each ${lang} lesson an icon`);
      assert.match(tree, new RegExp(`<div class="lesson-review">[\\s\\S]*?href="/language/${lang}/flashcards/"`), `${path} joins the ${lang} lessons at the flashcards`);
      assert.match(page, new RegExp(`<figure class="beside-art">\\s*<img[^>]*alt="[^"]*${drawing}`), `${path} shows the ${lang} drawing`);
    }
    for (const n of LESSONS) {
      const page = await html(`/language/${lang}/lesson-${n}/`);
      assert.match(page, /src="audio\.mp3"/, `${lang} lesson ${n}`);
      assert.match(page, new RegExp(`href="/language/#${lang}"`), `${lang} lesson ${n} links back`);
      assert.match(page, /addEventListener\('timeupdate'/, `${lang} lesson ${n} stops clips in background tabs`);
      await readFile(new URL(`../static/language/${lang}/lesson-${n}/audio.mp3`, import.meta.url));
    }
  });

  test(`The ${name} flashcards play audio from the lesson folders, one tab at a time`, async () => {
    const page = await html(`/language/${lang}/flashcards/`);
    assert.match(page, /'\.\.\/lesson-'\+cur\.l\.n\+'\/audio\.mp3'/);
    assert.match(page, /navigator\.locks/);
    assert.match(page, new RegExp(`All ${name} lessons`));
    {
      // A learner who saved progress with four lessons, one switched off, comes back to eight.
      const KEY = page.match(/KEY='([^']+)'/)[1];
      const saved = JSON.stringify({ c: {}, on: { 1: 1, 2: 0, 3: 1, 4: 1 } });
      const ctx = { KEY, LS: LESSONS.map(n => ({ n })), localStorage: { getItem: () => saved } };
      vm.createContext(ctx);
      vm.runInContext(page.match(/function load\(\)\{[\s\S]*?return v\}/)[0] + ';var v=load()', ctx);
      assert.deepEqual({ ...ctx.v.on }, { 1: 1, 2: 0, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }, `${lang} flashcards turn new lessons on and keep a lesson switched off`);
      for (const on of [true, 1, 'x', null, []]) {
        ctx.localStorage = { getItem: () => JSON.stringify({ on }) };
        vm.runInContext('v=load()', ctx);
        assert.deepEqual({ ...ctx.v.on }, Object.fromEntries(LESSONS.map(n => [n, 1])), `${lang} flashcards recover from a broken saved lesson list (${on})`);
        ctx.localStorage = { getItem: () => JSON.stringify(on) };
        vm.runInContext('v=load()', ctx);
        assert.deepEqual({ ...ctx.v.on }, Object.fromEntries(LESSONS.map(n => [n, 1])), `${lang} flashcards recover from broken saved progress (${on})`);
        assert.ok(!Array.isArray(ctx.v) && !Array.isArray(ctx.v.c) && !Array.isArray(ctx.v.onAt), `${lang} progress saved after ${JSON.stringify(on)} survives JSON`);
      }
    }
    assert.match(page, /setTimeout\(\(\)=>\{if\(!document\.hidden\)show\(true\)\}/, 'the finished screen wakes quietly when the next card is due');
    assert.match(page, /\$\('play'\)\.hidden=false;if\(quiet!==true\)play\(\)/, 'a quiet wake does not start audio');
    assert.match(page, /else start\(\)/, 'without Web Locks, the deck still opens');
    const deck = JSON.parse(page.match(/\[\{"n": 1[\s\S]*?\}\](?=\s*[;,)])/)[0]);
    assert.deepEqual(deck.map(l => l.n), LESSONS, `${lang} flashcards cover every lesson`);
    for (const l of deck) {
      const lesson = JSON.parse((await html(`/language/${lang}/lesson-${l.n}/`)).match(/const L=(\[\[[\s\S]*?\]\]);const N/)[1]);
      assert.equal(l.L.length, lesson.length, `${lang} lesson ${l.n} line count`);
      // Same words, meanings, characters and clip times; the lesson's last clip may run to the end (99).
      const key = (L, i) => [L[i][0], L[i][1], L[i][2], L[i][4] || null, i === L.length - 1 ? null : L[i][3]];
      l.L.forEach((_, i) => assert.deepEqual(key(l.L, i), key(lesson, i), `${lang} lesson ${l.n} line ${i + 1}`));
    }
  });

  test(`${name} flashcards merge grades from two tabs`, async () => {
    // Runs the page's own load, save and storage sync in simulated tabs that share one localStorage, as without Web Locks.
    const page = await html(`/language/${lang}/flashcards/`);
    const src = ['function today\\(\\)\\{[^}]*\\}', 'function load\\(\\)\\{[\\s\\S]*?return v\\}', "function save\\(\\)\\{[\\s\\S]*?\\$\\('warn'\\)\\.hidden=false\\}\\}", 'function synced\\(\\)\\{[^\\n]*\\}']
      .map(re => page.match(new RegExp(re))[0]).join('\n');
    const KEY = page.match(/KEY='([^']+)'/)[1];
    const store = new Map();
    const tabs = [];
    const tab = () => {
      // stale: a snapshot this tab reads instead of storage, to interleave two tabs' read and write.
      const ctx = { KEY, LS: [], $: () => ({}), stale: null };
      ctx.localStorage = {
        getItem: k => ctx.stale ?? store.get(k) ?? null,
        setItem: (k, v) => {
          const old = store.get(k);
          store.set(k, String(v));
          if (old !== String(v)) for (const t of tabs) if (t !== ctx) t.synced();
        },
      };
      vm.createContext(ctx);
      vm.runInContext(`var st;${src};st=load();
        function grade(id,at){if(!st.c[id])st.newDay=today(),st.newN=(st.newN||0)+1;st.c[id]={at,n:today()};save()}
        function toggle(n,v,at){st.on[n]=v;st.onAt[n]=at;save()}`, ctx);
      tabs.push(ctx);
      return ctx;
    };
    const disk = () => JSON.parse(store.get(KEY));
    const a = tab(), b = tab();
    a.grade('1-1', 1);
    b.grade('1-2', 2);
    b.grade('1-1', 4);
    a.st.c['1-1'] = { at: 3 };
    a.st.c['1-2'] = { at: 1.5 };
    a.localStorage.setItem(KEY, JSON.stringify(a.st));
    assert.equal(disk().c['1-1'].at, 4, 'a stale write is repaired: the newest grade of a card wins');
    assert.equal(disk().c['1-2'].at, 2, 'an older grade does not overwrite a newer one');

    a.stale = store.get(KEY);
    b.grade('1-3', 5);
    a.grade('1-4', 6);
    a.stale = null;
    a.synced();
    b.synced();
    assert.deepEqual(Object.keys(disk().c).sort(), ['1-1', '1-2', '1-3', '1-4'], 'two tabs saving at once keep both grades');
    for (const t of [a, b]) assert.equal(t.st.newN, 4, 'each tab counts every new card seen today');

    // a switches lesson 2 off while b, reading stale storage, grades a card and saves.
    b.stale = store.get(KEY);
    a.toggle(2, 0, 10);
    b.grade('1-7', 11);
    b.stale = null;
    a.synced();
    b.synced();
    assert.equal(disk().on[2], 0, 'a stale save keeps the other tab\'s lesson switch');
    assert.ok(disk().c['1-7'], 'and keeps its own grade');
    b.toggle(2, 1, 12);
    a.synced();
    assert.equal(disk().on[2], 1, 'the newest switch of a lesson wins');
    assert.equal(a.st.on[2], 1, 'and reaches the other tab');
    assert.match(page, /st\.onAt\[l\.n\]=Math\.max\(Date\.now\(\),\(st\.onAt\[l\.n\]\|\|0\)\+1\)/, 'a later switch outranks an earlier one even if the clock went back');
    assert.match(page, /c\.at=Math\.max\(now,\(c\.at\|\|0\)\+1\)/, 'a later grade outranks an earlier one even if the clock went back');

    // Storage events arrive late: b saves from a stale read, then a closes before b's event reaches it.
    const real = new Map(tabs.map(t => [t, t.synced]));
    for (const t of tabs) t.synced = () => {};
    const snap = store.get(KEY);
    a.grade('1-5', 7);
    b.stale = snap;
    b.grade('1-6', 8);
    b.stale = null;
    assert.ok(!disk().c['1-5'], 'b\'s stale write dropped a\'s grade');
    a.synced = real.get(a);
    const on = {};
    Object.assign(a, { active: true, addEventListener: (type, fn) => { on[type] = fn; } });
    vm.runInContext(page.match(/addEventListener\('pagehide',[^\n]*/)[0], a);
    on.pagehide();
    assert.ok(disk().c['1-5'] && disk().c['1-6'], 'closing the tab saves its missed grade back before it goes');
  });
}
