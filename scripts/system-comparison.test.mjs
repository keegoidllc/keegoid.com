import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const output = process.env.KEEGOID_PUBLIC_DIR || fileURLToPath(new URL('../public/', import.meta.url));
for (const [language, file, labels] of [
  ['en', 'index.html', ['The paid guide','The promise','My example','What you build','What you get','Who helps you']],
  ['es', 'es/index.html', ['La guía de pago','La promesa','Mi ejemplo','Qué creas','Qué obtienes','Quién te ayuda']],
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
    assert.equal(benefits?.[1], labels[4]);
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
    assert.doesNotMatch(section, /<form|stripe\.com|\$\d/);
  });
}

for (const es of [false, true]) {
  const lang = es ? 'es' : 'en';
  test(lang + ' homepage leads with Daily and Front Desk, with working examples before signup is enabled', async () => {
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
    assert.deepEqual(ids, ['overview', 'systems', 'delegation', 'care', 'more', 'posts']);
    const links = [...doc.matchAll(/<th class="systems-name"[^>]*><a href="([^"]+)"/g)].map(m => m[1]);
    const actions = [...doc.matchAll(/<a class="guide-action" href="([^"]+)"/g)].map(m => m[1]);
    if (actions.length) {
      assert.deepEqual(actions, links.slice(0, 2));
      assert.equal(doc.match(/id="more"[\s\S]*?<a class="home-more" href="([^"]+)"/)?.[1], links[2]);
    } else {
      assert.deepEqual(links, ['#daily', '#front', '#more']);
      assert.equal((doc.match(/<details class="guide-sample">/g) ?? []).length, 3);
    }
    assert.doesNotMatch(doc, /<form\b|\/Users\/|\/private\/business\//i);
    for (const [, , content] of paths) assert.doesNotMatch(content, /stripe\.com|\$\d/i);
    for (const [sample] of doc.matchAll(/<details class="guide-sample">[\s\S]*?<\/details>/g)) {
      assert.doesNotMatch(sample, /stripe\.com|\$\d/i);
    }
  });
}
