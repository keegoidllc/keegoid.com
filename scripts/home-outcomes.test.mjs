import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const output = process.env.KEEGOID_PUBLIC_DIR || fileURLToPath(new URL('../public/', import.meta.url));
const page = route => readFile(resolve(output, route, 'index.html'), 'utf8');
const text = html => html.replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|#160);/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

// Compare whole amounts so the monthly $10 cannot be satisfied by the annual $100.
function prices(html) {
  return [...text(html).matchAll(/\$\s*(\d+(?:[.,]\d+)?)/g)].map(m => m[1].replace(',', '.'));
}
function requirePrices(html, expected, label) {
  const actual = prices(html);
  for (const price of expected) {
    assert.ok(actual.includes(price), label + ' is missing $' + price + ' among ' + actual.join(', '));
  }
}

for (const lang of ['en', 'es']) {
  const es = lang === 'es';
  const annual = es ? /Plan anual · Paga 10 meses y recibe 12/ : /Annual plan · Pay for 10 months, get 12/;
  const service = (enSlug, esSlug) => page(es ? 'es/servicios/' + esSlug : 'services/' + enSlug);

  test(lang + ' service pages retain individual rates and annual care savings', async () => {
    const panel = async (enSlug, esSlug) => {
      const doc = await service(enSlug, esSlug);
      const markup = doc.match(/<aside\b[^>]*class="price-panel[^"]*"[^>]*>[\s\S]*?<\/aside>/)?.[0];
      assert.ok(markup, 'Missing rate panel for ' + enSlug);
      return markup;
    };
    requirePrices(await panel('personal-ai-session', 'evaluacion-ia-personal'), ['100', '150'], 'Assessment and setup');
    requirePrices(await panel('business-ai-assessment', 'evaluacion-ia-empresas'), ['250'], 'Business assessment');
    for (const [enSlug, esSlug, monthly] of [
      ['guilt-free-it', 'soporte-informatico', ['30', '50']],
      ['backups', 'copias-de-seguridad', ['10']],
    ]) {
      const rates = await panel(enSlug, esSlug);
      assert.deepEqual([...new Set(prices(rates))], monthly, enSlug);
      assert.match(text(rates), annual);
    }
  });

  test(lang + ' the walk connects the two promises immediately before the overview', async () => {
    const doc = await page(es ? 'es' : '');
    const paths = doc.match(/<section\b[^>]*class="home-paths"[^>]*>[\s\S]*?<\/section>/);
    assert.ok(paths, 'Missing the two guide promises');
    const after = doc.slice(paths.index + paths[0].length);
    const line = after.match(/^\s*<p\b[^>]*class="walk-line"[^>]*>([\s\S]*?)<\/p>\s*<section\b[^>]*id="overview"/);
    assert.ok(line, 'The walk belongs directly between the promises and the overview');
    const sentences = [...line[1].matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/g)].map(m => text(m[1]));
    assert.deepEqual(sentences, es
      ? ['Daily pone tu caminata en el calendario.', 'Front Desk te ayuda a hacerla realidad.']
      : ['Daily puts the walk on your calendar.', 'Front Desk helps you actually take it.']);
    assert.equal(text(line[1]), sentences.join(' '));
  });

  test(lang + ' overview connects five offerings to outcomes and localized destinations', async () => {
    const doc = await page(es ? 'es' : '');
    const overview = doc.match(/<section\b[^>]*\bid="overview"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(overview, 'Missing overview');
    const table = overview.match(/<table\b[^>]*>[\s\S]*?<\/table>/)?.[0];
    assert.ok(table, 'The overview should make the five outcomes easy to compare');
    const body = table.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/)?.[1];
    assert.ok(body);
    const guides = [...doc.matchAll(/<th class="systems-name"[^>]*>\s*<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
    assert.equal(guides.length, 3);
    const rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) => {
      const link = row.match(/<th\b[^>]*>[\s\S]*?<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/th>/);
      const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)];
      assert.ok(link, 'Each offering has a linked row heading');
      assert.equal(cells.length, 1, 'Each offering has one outcome');
      return { name: text(link[2]).replace(/\s*[→↗]$/, ''), href: link[1], benefit: text(cells[0][1]) };
    });
    assert.deepEqual(rows.map(row => [row.name, row.href]), [
      ['Keegoid Daily', guides[0]],
      ['Keegoid Front Desk', guides[1]],
      ['Keegoid Show & Sell', guides[2]],
      ['Guilt-Free IT', es ? '/es/servicios/soporte-informatico/' : '/services/guilt-free-it/'],
      [es ? 'Copias de seguridad gestionadas' : 'Managed Backups', es ? '/es/servicios/copias-de-seguridad/' : '/services/backups/'],
    ]);
    const benefits = rows.map(row => row.benefit);
    if (es) {
      const topics = [/salud|sano|sana/i, /delegar.*consultas.*IA/i, /ingresos|ganar/i, /computadora|equipo/i, /recuperar|restaurar/i];
      benefits.forEach((benefit, i) => assert.match(benefit, topics[i], rows[i].name));
    } else {
      assert.match(text(overview), /How everything fits together/);
      assert.deepEqual(benefits, [
        'A personalized system for pursuing more healthy years.',
        'A guide to delegating routine customer requests to your AI while keeping the final say on exceptions.',
        'A way to earn income from your knowledge with less dependence on selling your time.',
        'A monthly plan for computer maintenance and remote help from Keegan.',
        'Peace of mind and help recovering what matters.',
      ]);
    }
  });

  test(lang + ' homepage shows monthly care rates and the optional backup fee before the annual offer', async () => {
    const doc = await page(es ? 'es' : '');
    const care = doc.match(/<section\b[^>]*\bid="care"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(care, 'Missing computer care');
    const list = care.match(/<dl class="care-rates"[^>]*>[\s\S]*?<\/dl>/)?.[0];
    assert.ok(list && care.indexOf(list) < care.indexOf('class="annual-care"'));
    assert.match(text(care), es ? /Precios mensuales por computadora/ : /Monthly prices per computer/);
    const labels = es
      ? ['Soporte para uso personal', 'Soporte para uso empresarial', 'Gestión opcional de copias de seguridad']
      : ['Personal computer care', 'Business computer care', 'Optional backup care'];
    const rows = [...list.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([^<]+)<\/dd>/g)];
    assert.deepEqual(rows.map(m => m[1]), labels);
    assert.deepEqual(rows.map(m => m[2]), ['$30', '$50', '+$10']);
    const pricing = await page(es ? 'es/precios' : 'pricing');
    const plans = pricing.match(/<section\b[^>]*aria-labelledby="pricing-care"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(plans);
    assert.deepEqual(prices(care), prices(plans), 'Monthly rates match Pricing without additional totals');
    assert.match(text(care), es ? /USD, más impuestos aplicables/ : /USD, plus applicable tax/);
    assert.match(text(care), annual);
    const terms = care.match(/<span id="care-terms">([^<]+)<\/span>/)?.[1];
    assert.match(terms, es ? /Backblaze cobra su suscripción aparte/ : /Backblaze bills separately/);
    assert.match(text(care), es ? /tarifa piloto/ : /pilot rate/);
  });

  test(lang + ' homepage keeps the two priced AI offers separate from guide and care prices', async () => {
    const doc = await page(es ? 'es' : '');
    const care = doc.match(/<section\b[^>]*\bid="care"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(care, 'Missing computer care');
    const more = doc.match(/<section\b[^>]*\bid="more"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(more, 'Missing the additional services section');
    const outside = doc.replace(more, '');
    assert.doesNotMatch(doc, /#bundles\b|id="bundles"|data-bundle\b|<form\b|data-buy\b|\/checkout\b/i);
    assert.doesNotMatch(text(doc), /\bbundles?\b|\bpaquetes?\b|\b10\s*%/i);
    const comparison = doc.match(/<section id="systems"[\s\S]*?<\/section>/)?.[0];
    assert.ok(comparison);
    const guideNote = /<small class="home-guide-price">[\s\S]*?<\/small>/g;
    assert.deepEqual(prices(outside.replace(comparison, '').replace(care, '').replace(guideNote, '')), [], 'Keep prices out of the overview, guide examples and navigation');
    assert.deepEqual([...new Set(prices(more.replace(guideNote, '')))], ['125', '250']);
    assert.doesNotMatch(es ? doc : outside, /stripe\.com|is-payment/i);
    assert.doesNotMatch(more, /href="(?:\/services\/personal-ai-session\/|\/es\/servicios\/evaluacion-ia-personal\/)"/);
    const serviceLinks = /href="(?:\/services\/|\/es\/servicios\/|https:\/\/buy\.stripe\.com\/)/;
    for (const [details] of more.matchAll(/<details\b[\s\S]*?<\/details>/g)) {
      assert.doesNotMatch(details, serviceLinks, 'Keep service links outside expandable guide examples');
    }
  });
}

async function delegation(es) {
  const html = await page(es ? 'es' : '');
  const demo = html.match(/<section[^>]*id="delegation"[\s\S]*?<\/section>/)?.[0];
  assert.ok(demo, 'Missing Front Desk example');
  return demo;
}

function messages(html) {
  return [...html.matchAll(/<p class="case-message[^"]*">\s*<strong>([^<]+)<\/strong>([\s\S]*?)<\/p>/g)]
    .map(([, role, body]) => ({ role: text(role), body: text(body) }));
}

for (const lang of ['en', 'es']) {
  const es = lang === 'es';
  const customer = es ? 'Cliente' : 'Customer';
  const owner = es ? 'Tú · Responsable del negocio' : 'You · Business owner';
  const agent = es ? 'Agente de IA para ti' : 'AI agent to you';
  const reply = es ? 'Agente de IA para el cliente' : 'AI agent to customer';

  test(lang + ' Front Desk resolves three requests before involving the owner', async () => {
    const demo = await delegation(es);
    const resolved = demo.indexOf('<div class="case-resolved">');
    const setup = text(demo.slice(0, resolved));
    assert.match(setup, es ? /Guilt-Free IT.*soporte informático de pago.*Front Desk/ : /Guilt-Free IT.*paid computer support.*Front Desk/);
    assert.match(setup, es ? /al frente de Guilt-Free IT/ : /running Guilt-Free IT/);
    const incoming = demo.indexOf('<div class="case-incoming">');
    assert.ok(resolved >= 0 && resolved < incoming, 'Show completed work first');
    const routine = demo.slice(resolved, incoming);
    assert.doesNotMatch(routine, /href="#case-|case-(?:private|owner|actions|button)/);
    const requests = [...routine.matchAll(/<details class="routine-request"[^>]*>([\s\S]*?)<\/details>/g)];
    assert.equal(requests.length, 3);
    const topics = es ? [/copia|respaldo/i, /recibo|factura/i, /lunes/i] : [/back.?up/i, /receipt/i, /Monday/i];
    const conversations = requests.map(([, request], i) => {
      const summary = request.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/)?.[1];
      assert.ok(summary, 'Each resolved request opens independently');
      assert.match(text(summary), topics[i]);
      assert.match(text(summary), /\?.*\S/, 'Show the question and outcome even when collapsed');
      const lines = messages(request);
      assert.deepEqual(lines.map(m => m.role), i === 0 ? [customer, reply, customer, reply] : [customer, reply]);
      assert.ok(lines.every(m => m.body), 'Each speaker has a message');
      for (const line of lines) {
        assert.doesNotMatch(line.body, es ? /tu aprobación|¿(?:le pregunto|apruebas)/i : /your approval|may I ask them|do you approve/i);
      }
      return lines;
    });
    const [laptop, receipt, appointment] = conversations;
    assert.match(laptop[0].body, es ? /otr[oa]/i : /other/i);
    assert.match(laptop[1].body, es ? /(?:nombre|equipo|computadora|portátil|cuál).*\?/i : /(?:name|which|laptop).*\?/i);
    assert.match(laptop[2].body, es ? /Viajes/i : /Travel/i);
    assert.match(laptop[3].body, es ? /ya\b/i : /already/i);
    assert.match(receipt[0].body, topics[1]);
    assert.match(appointment.at(-1).body, topics[2]);
  });

  test(lang + ' Front Desk demo offers separate guide and computer support paths', async () => {
    const doc = await page(es ? 'es' : '');
    const paths = doc.match(/<div class="desk-paths">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(paths);
    const guide = doc.match(/id="front">[\s\S]*?class="guide-action" href="([^"]+)"/)?.[1];
    assert.deepEqual([...paths.matchAll(/href="([^"]+)"/g)].map(m => m[1]),
      [guide, es ? '/es/guilt-free-it/' : '/guilt-free-it/']);
  });

  test(lang + ' Front Desk sends only the after-hours exception to the owner', async () => {
    const demo = await delegation(es);
    assert.match(text(demo), es ? /simulación/i : /scripted/i);
    assert.match(text(demo), es ? /en desarrollo/i : /in development/i);
    assert.equal(demo.match(/class="case-incoming"/g)?.length, 1);
    const escalation = demo.slice(demo.indexOf('<div class="case-incoming">'));
    assert.doesNotMatch(escalation, /case-ask|laptop|computadora|portátil|qué equipo|which device/i);
    const [request] = messages(escalation);
    assert.equal(request.role, es ? 'Dueña de la panadería · Clienta de Guilt-Free IT' : 'Bakery owner · Guilt-Free IT customer');
    assert.match(text(demo), es ? /Guilt-Free IT · Bandeja de soporte/ : /Guilt-Free IT · Customer support inbox/);
    assert.match(request.body, es ? /sábado/i : /Saturday/i);
    assert.match(request.body, /5:30/);
    assert.match(text(escalation), es ? /panadería/i : /bakery/i);
    const panel = name => {
      const body = demo.match(new RegExp('<div class="case-panel" id="case-' + name + '"[\\s\\S]*?(?=\\s*<div class="case-panel"|</aside>)'))?.[0];
      assert.ok(body, 'Missing transcript for ' + name);
      return body;
    };
    const roles = name => messages(panel(name)).map(m => m.role);
    assert.deepEqual(roles('start'), [agent]);
    assert.match(messages(panel('start'))[0].body, es ? /horario|excepción/i : /hours|exception/i);
    assert.deepEqual([...panel('start').matchAll(/<a class="case-button[^"]*" href="#case-(\w+)"/g)].map(m => m[1]), ['book', 'decline', 'chat']);
    for (const choice of ['start', 'chat']) assert.match(panel(choice), /<a class="case-link" href="#case-takeover">/);
    const results = new Set();
    for (const choice of ['book', 'decline', 'approved']) {
      assert.deepEqual(roles(choice), [owner, reply]);
      assert.match(panel(choice), /case-owner[\s\S]*case-destination[\s\S]*case-outgoing[\s\S]*case-status/);
      const result = panel(choice).match(/<p class="case-status">[\s\S]*?<\/strong>([\s\S]*?)<\/p>/)?.[1];
      assert.ok(result && text(result), 'Explain the simulated outcome for ' + choice);
      results.add(text(result));
    }
    assert.equal(results.size, 3, 'Booking, declining and approving an alternative have different consequences');
    assert.deepEqual(roles('chat'), [owner, agent, es ? 'Borrador para el cliente' : 'Draft for the customer']);
    const draft = messages(panel('chat')).at(-1).body;
    assert.ok(draft, 'The owner must see a draft before approval');
    assert.equal(messages(panel('approved')).at(-1).body, draft);
    assert.match(panel('chat'), /href="#case-approved"/);
    assert.match(text(panel('chat')), es ? /aprobación|apruebes/i : /approval|approve/i);
    assert.deepEqual(roles('takeover'), [owner, agent]);
    assert.match(text(panel('takeover')), es ? /historial/i : /history/i);
    for (const choice of ['chat', 'book', 'decline', 'approved', 'takeover']) assert.match(panel(choice), /href="#case-start"/);
    assert.doesNotMatch(demo, /<form\b|<script\b|<input\b|href="(?!#case-)/);
  });
}
