import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const output = process.env.KEEGOID_PUBLIC_DIR || fileURLToPath(new URL('../public/', import.meta.url));
for (const [language, file, labels] of [
  ['en', 'index.html', ['The paid guide','One-time price','The promise','My example','What you build','What you get','Who helps you']],
  ['es', 'es/index.html', ['La guía de pago','Precio (pago único)','La promesa','Mi ejemplo','Qué creas','Qué obtienes','Quién te ayuda']],
]) {
  test(language + ' homepage compares three guides grouped by channel without opening sales', async () => {
    const doc = await readFile(resolve(output, file), 'utf8');
    assert.equal((doc.match(/id="systems"/g) || []).length, 1);
    const comparison = doc.match(/<details\b([^>]*class="guide-comparison"[^>]*)>([\s\S]*?)<\/details>/);
    assert.ok(comparison, 'The detailed guide comparison can be expanded');
    assert.doesNotMatch(comparison[1], /\bopen\b/);
    assert.match(comparison[2], /<summary\b[^>]*>[\s\S]+?<\/summary>/);
    const section = comparison[2].match(/<section id="systems"[\s\S]*?<\/section>/)?.[0];
    assert.match(section, /Longevity, Reconsidered[\s\S]*Keegoid Tech/);
    assert.match(section, /Keegoid Daily[\s\S]*Keegoid Front Desk[\s\S]*Keegoid Show &amp; Sell/);
    const promiseRow = section.match(/<tr role="row" class="systems-promises">([\s\S]*?)<\/tr>/)?.[1];
    assert.ok(promiseRow, 'The three promises belong together below the guide names');
    assert.deepEqual([...promiseRow.matchAll(/<\/span>([^<]+)<\/td>/g)].map(m => m[1].replace(/\s+/g, ' ')), language === 'en'
      ? ['Build your own longevity system.', 'You decide how much to delegate.', 'Show how you do it. Sell the method.']
      : ['Crea tu propio sistema de longevidad.', 'Tú decides cuánto delegar.', 'Muestra cómo lo haces. Vende tu método.']);
    const benefits = section.match(/<tr role="row" class="systems-benefits">\s*<th scope="row" role="rowheader">([^<]+)<\/th>/);
    assert.equal(benefits?.[1], labels[5]);
    assert.match(section, /Guilt-Free IT/);
    assert.match(section, language === 'es' ? /en desarrollo/ : /in development/);
    assert.deepEqual([...section.matchAll(/<th scope="row"[^>]*>([^<]*)<\/th>/g)].map(m => m[1]), labels);
    assert.equal((section.match(/scope="col"/g) || []).length, 4);
    assert.match(section, /scope="colgroup"[^>]*colspan="2">Keegoid Tech/);
    assert.equal((section.match(/class="systems-name"/g) || []).length, 3);
    assert.doesNotMatch(doc, /the two Keegoid guides|las dos guías de Keegoid/);
    const links = [...section.matchAll(/<th class="systems-name"[^>]*><a href="([^"]+)" hreflang="([^"]+)">([^<]+)/g)];
    if (links.length) {
      assert.deepEqual(links.map(m => m[3]), ['Keegoid Daily', 'Keegoid Front Desk', 'Keegoid Show &amp; Sell']);
      assert.ok(links.every(m => m[2] === language), 'Guide signup language must match the page');
      assert.equal(new Set(links.map(m => m[1])).size, 3);
    }
    assert.equal((section.match(/href=/g) || []).length, links.length, 'Only guide names can link out of the comparison');
  });

  test(language + ' homepage and guide comparisons show the same one-time prices and both editions', async () => {
    const note = language === 'es'
      ? 'Pago único en USD. Incluye las versiones en inglés y español.'
      : 'One-time payment in USD. Includes both English and Spanish editions.';
    for (const path of ['', 'daily', 'front-desk', 'show-sell']) {
      const page = resolve(output, language === 'es' ? 'es' : '', path, 'index.html');
      const doc = await readFile(page, 'utf8');
      const section = doc.match(/<section id="systems"[\s\S]*?<\/section>/)?.[0];
      assert.ok(section, page);
      assert.doesNotMatch(section, /<form|stripe\.com|checkout|data-buy/i);
      assert.match(section, /<table\b[^>]*aria-describedby="systems-price-note"/);
      const rows = [...section.matchAll(/<tr role="row" class="(systems-[^"]+)">([\s\S]*?)<\/tr>/g)];
      assert.deepEqual(rows.slice(0, 3).map(m => m[1]), ['systems-names', 'systems-prices', 'systems-promises'], page);
      const prices = rows[1][2];
      assert.doesNotMatch(section.replace(prices, ''), /\$\d/, page);
      assert.equal(prices.match(/<th scope="row" role="rowheader">([^<]+)<\/th>/)?.[1], labels[1]);
      const cells = [...prices.matchAll(/<td role="cell"><span class="systems-mobile" aria-hidden="true">([^<]+)<\/span><strong>(\$\d+)<\/strong><\/td>/g)];
      assert.deepEqual(cells.map(m => m[1]), [labels[1], labels[1], labels[1]], page);
      assert.deepEqual(cells.map(m => m[2]), ['$99', '$299', '$79'], page);
      assert.equal(section.match(/<\/table>\s*<p class="systems-price-note" id="systems-price-note">([^<]+)<\/p>/)?.[1], note, page);
    }
  });
}

for (const es of [false, true]) {
  const lang = es ? 'es' : 'en';
  test(lang + ' homepage leads with Daily and Front Desk, with consistent links to all three resources', async () => {
    const doc = await readFile(resolve(output, es ? 'es/index.html' : 'index.html'), 'utf8');
    const copy = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const heading = doc.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g);
    assert.deepEqual(heading?.map(copy), [es
      ? 'Más años con salud. Más tiempo para disfrutarlos.'
      : 'More healthy years. More time to enjoy them.']);
    const paths = [...doc.matchAll(/<article class="home-path" id="([^"]+)">([\s\S]*?)<\/article>/g)];
    assert.deepEqual(paths.map(m => m[1]), ['daily', 'front']);
    assert.deepEqual(paths.map(m => copy(m[2].match(/<h3>.*?<\/h3>/)[0])), es
      ? ['Crea tu propio sistema de longevidad.', 'Tú decides cuánto delegar.']
      : ['Build your own longevity system.', 'You decide how much to delegate.']);
    const ids = [...doc.matchAll(/<section[^>]* id="(overview|systems|delegation|care|more|posts)"/g)].map(m => m[1]);
    assert.deepEqual(ids, ['overview', 'systems', 'delegation', 'more', 'care', 'posts']);
    const links = [...doc.matchAll(/<th class="systems-name"[^>]*><a href="([^"]+)"/g)].map(m => m[1]);
    const actions = [...doc.matchAll(/<a class="guide-action" href="([^"]+)"/g)].map(m => m[1]);
    assert.match(doc, /id="more"[\s\S]*?lang="en">Keegoid Show &amp; Sell<\/p>/);
    assert.equal(actions.length, 3);
    assert.deepEqual(actions, links);
    assert.doesNotMatch(doc, /class="guide-sample"/);
    assert.doesNotMatch(doc, /<form\b|\/Users\/|\/private\/business\//i);
    const more = doc.match(/<section [^>]*id="more"[^>]*>([\s\S]*?)<div id="home-services"/)?.[1];
    const sections = [...paths.map(m => m[2]), more];
    for (const [i, price] of ['$99', '$299', '$79'].entries()) {
      const section = sections[i];
      const offer = section.match(/<a class="guide-action" href="([^"]+)">([\s\S]*?)<\/a>\s*<small class="home-guide-price">([\s\S]*?)<\/small>/);
      assert.ok(offer, 'Show the guide price directly below the free action');
      assert.equal(offer[1], links[i]);
      assert.match(copy(offer[2]), es ? /gratis|gratuito/i : /free/i);
      assert.deepEqual(copy(section).match(/\$\d+/g), [price]);
      assert.equal(copy(offer[3]), es
        ? `Guía completa en desarrollo · ${price} USD Pago único · Inglés y español`
        : `Full guide in development · ${price} USD One-time payment · English and Spanish`);
      assert.doesNotMatch(section, /stripe\.com|<details|checkout|data-buy/i);
    }
  });
}
