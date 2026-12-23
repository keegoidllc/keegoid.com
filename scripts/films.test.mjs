import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { cues, films } from './films.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.env.KEEGOID_PUBLIC_DIR || resolve(root, 'public'));
const all = await films();
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

test('Film files and addresses are never shared', () => {
  assert(all.length, 'No film pages found');
  for (const key of ['title', 'date']) {
    assert.equal(new Set(all.map(film => film.en[key])).size, all.length, key);
  }
  assert.equal(new Set(all.flatMap(film => [film.en.video, film.es.video])).size, all.length * 2, 'video');
  for (const lang of ['en', 'es']) {
    assert.equal(new Set(all.map(film => film.routes[lang])).size, all.length, lang);
  }
});

for (const film of all) {
  test(`${film.en.title}: both pages tell the same story`, () => {
    const { en, es } = film;
    for (const key of ['draft', 'guide', 'date']) assert.equal(es[key], en[key], key);
    for (const key of ['sources', 'cited']) assert.deepEqual(es[key], en[key], key);
    assert.equal(en.guide, 'daily');
    assert.equal(es.chapters.length, en.chapters.length, 'chapters');
    for (const page of [en, es]) {
      assert.match(page.video, /^[a-z0-9-]+\.mp4$/);
      assert(page.video.startsWith(film.id + '-'), page.video);
      assert.equal(page.video.startsWith(film.id + '-es-'), page === es, 'Only the Spanish film is named <name>-es-: ' + page.video);
      assert.equal(page.chapters[0], 0);
      page.chapters.forEach((at, i) => assert(at < page.seconds && (!i || at > page.chapters[i - 1]), 'Chapter ' + at));
    }
    assert.deepEqual([...new Set(en.cited)].sort(), [...en.sources].sort(), 'Cite every source, and only listed ones');
  });

  for (const audio of ['en', 'es']) test(`${film.en.title}: subtitles match and are readable, ${audio} film`, async () => {
    const [en, es] = await Promise.all(['en', 'es'].map(lang => cues(film.id, `${audio}/captions.${lang}.vtt`)));
    const speakers = list => list.map(cue => cue.speaker).filter(Boolean);
    assert.deepEqual(speakers(es), speakers(en), 'Speakers');
    for (const [lang, list] of Object.entries({ en, es })) {
      assert(list.length, lang);
      list.forEach((cue, i) => {
        const at = `${lang} ${cue.start}s: ${cue.lines.join(' / ')}`;
        const spoken = cue.lines.join(' ').replace(/^[A-Z]+: /, '');
        assert(cue.end > cue.start && cue.end <= film[audio].seconds + 1, at);
        if (i) assert(cue.start >= list[i - 1].end - .001, 'Overlap at ' + at);
        assert(cue.lines.length <= 2 && cue.lines.every(line => line.trim() && line.length <= 42), at);
        // Captions follow the voice word for word. Translations have to be read, so they go slower.
        if (lang !== audio) assert(spoken.length / (cue.end - cue.start) <= 20, 'Too fast to read: ' + at);
      });
    }
  });

  test(`${film.en.title}: both transcripts carry the same on-screen text`, async () => {
    const [en, es] = await Promise.all(['en', 'es'].map(lang => cues(film.id, `${lang}/screen.vtt`)));
    const numbers = list => list.map(cue => (cue.lines.join(' ').match(/\d+(?:\.\d+)?/g) ?? []).sort());
    assert.equal(es.length, en.length);
    for (const [lang, list] of Object.entries({ en, es })) {
      list.forEach((cue, i) => assert(cue.end > cue.start && cue.end <= film[lang].seconds + 1 && (!i || cue.start >= list[i - 1].start), `${lang}: ${cue.lines.join(' ')}`));
    }
    en.forEach((cue, i) => { if (!/feet/.test(cue.lines[0])) assert.deepEqual(numbers([es[i]]), numbers([cue]), cue.lines[0]); });
  });

  test(`${film.en.title}: each film has its own files`, async () => {
    for (const name of ['captions.en.vtt', 'captions.es.vtt', 'screen.vtt', 'poster.jpg']) {
      const [en, es] = await Promise.all(['en', 'es'].map(lang => readFile(resolve(root, 'assets/films', film.id, lang, name))));
      assert(!en.equals(es), name + ' is the same in both folders');
    }
  });

  test(`${film.en.title}: ${film.published ? 'published pages are complete' : 'draft stays off the site'}`, async () => {
    for (const lang of ['en', 'es']) {
      const own = `/films/${film.id}/${lang}/`;
      const file = resolve(output, film.routes[lang].slice(1), 'index.html');
      if (!film.published) {
        await assert.rejects(access(file), film.routes[lang]);
        continue;
      }
      const html = await readFile(file, 'utf8');
      const video = html.match(/<video\b[\s\S]*?<\/video>/)?.[0];
      assert(video, 'Missing player');
      const source = video.match(/<source src="?([^"\s>]+)/)?.[1];
      assert.match(source, /^https:\/\//, 'The film needs a public address');
      assert(source.endsWith('/' + film[lang].video));
      const tracks = [...video.matchAll(/<track [^>]*>/g)].map(match => match[0]);
      assert.deepEqual(tracks.map(track => track.match(/srclang="?(\w+)/)[1]), ['en', 'es']);
      for (const track of tracks) {
        const src = track.match(/ src="?([^"\s>]+)/)[1];
        assert(src.startsWith(own), 'Subtitles must be the ones for this film, on this site: ' + src);
        await access(resolve(output, src.slice(1)));
        assert.equal(/ default\b/.test(track), track.includes(`srclang="${lang}"`) || track.includes(`srclang=${lang}`));
      }
      const main = html.match(/<main\b[\s\S]*?<\/main>/)[0];
      assert(video.match(/ poster="?([^"\s>]+)/)[1].startsWith(own), 'Poster');
      for (const name of ['og:image', 'twitter:image']) {
        const image = html.match(new RegExp(`<meta (?:property|name)="?${name}"? content="?([^"\\s>]+)`))?.[1];
        assert(image && new URL(image).pathname.startsWith(own), `${name}: ${image}`);
      }
      const ids = new Set([...html.matchAll(/ id="?([^"\s>]+)/g)].map(match => match[1]));
      for (const [, id] of html.matchAll(/href="?#((?:source|cite)[^"\s>]*)/g)) assert(ids.has(id), '#' + id);
      for (const link of [lang === 'es' ? '/es/daily/' : '/daily/', lang === 'es' ? '/es/longevity/' : '/longevity/']) {
        assert(main.includes(`href="${link}"`), link);
      }
      assert.match(plain(main), lang === 'es' ? /voces de IA/ : /AI voices/);
      assert.doesNotMatch(main, /<iframe|<form\b|\$\d|noindex|localhost|films-local/i);
      const data = JSON.parse(html.match(/<script type="?application\/ld\+json"?>([\s\S]*?)<\/script>/)[1]);
      assert.equal(data['@type'], 'VideoObject');
      assert.equal(data.contentUrl, source);
      assert.equal(data.inLanguage, lang);
      assert.equal(new URL(data.url).pathname, film.routes[lang]);
      assert.equal(data.duration, `PT${Math.floor(film[lang].seconds / 60)}M${film[lang].seconds % 60}S`);
      assert(new URL(data.thumbnailUrl).pathname.startsWith(own), data.thumbnailUrl);
      const letters = text => text.replace(/&#?\w+;/g, '').replace(/[^\p{L}\d]/gu, '');
      const transcript = letters(plain(main.match(/<details\b[\s\S]*?<\/details>/)[0]));
      for (const name of [`captions.${lang}.vtt`, 'screen.vtt']) for (const cue of await cues(film.id, `${lang}/${name}`)) {
        const words = cue.lines.join(' ').replace(/^[A-Z]+: /, '');
        assert(transcript.includes(letters(words)), 'Missing from the transcript: ' + words);
      }
    }
  });
}

test('The hosts are quoted word for word, and the link opens the film at their last line', async () => {
  const letters = words => words.replace(/[^\p{L}\d]/gu, '').toLowerCase();
  for (const lang of ['en', 'es']) {
    const source = await readFile(resolve(root, lang === 'es' ? 'content/longevity.es.md' : 'content/longevity.md'), 'utf8');
    const lines = [...source.matchAll(/\{ speaker = "(\w+)", line = "([^"]+)" \}/g)].map(([, speaker, line]) => ({ speaker, line }));
    const [, id, at] = source.match(/^film = \{ page = "([^"]+)", at = ([\d.]+),/m);
    const film = all.find(item => item.id === id);
    assert(film?.published, 'Quote a published film: ' + id);
    // Join the captions into whole turns, one per change of speaker.
    const turns = [];
    for (const cue of await cues(id, `${lang}/captions.${lang}.vtt`)) {
      const words = cue.lines.join(' ').replace(/^[A-Z]+: /, '');
      if (cue.speaker || !turns.length) turns.push({ speaker: cue.speaker, words, start: cue.start });
      else turns.at(-1).words += ' ' + words;
    }
    const first = turns.findIndex(turn => letters(turn.words).endsWith(letters(lines[0].line)));
    assert(first >= 0, `${lang}: ${lines[0].line}`);
    lines.forEach(({ speaker, line }, i) => {
      assert.equal(turns[first + i].speaker, speaker.toUpperCase(), line);
      assert.equal(letters(turns[first + i].words), letters(line), lang);
    });
    const last = turns[first + lines.length - 1].start;
    assert(Number(at) <= last && last - Number(at) < .1, `${lang}: open the film at ${last}`);
    const html = await readFile(resolve(output, lang === 'es' ? 'es/longevity/index.html' : 'longevity/index.html'), 'utf8');
    assert(html.includes(`${film.routes[lang]}#t=${at}`), lang);
  }
});

test('Chapters, shared times and going back move the film as expected', {
  skip: process.env.KEEGOID_VERIFY_LAYOUT !== '1' || !all.some(film => film.published),
}, async () => {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ channel: 'chrome' });
  const origin = 'https://keegoid.com';
  try {
    for (const film of all.filter(film => film.published)) for (const lang of ['en', 'es']) {
      const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      // Only the Hugo build answers. The film itself never loads, so this also covers a failed film.
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin) return route.abort();
        return route.fulfill({ path: resolve(output, '.' + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '')) });
      });
      const at = expected => page.waitForFunction(time => document.getElementById('film').currentTime === time, expected);
      const jump = hash => page.evaluate(to => { location.hash = to; }, hash);
      const [, second, third] = film[lang].chapters;

      await page.goto(`${origin}${film.routes[lang]}#t=${second}`);
      await at(second);
      await jump('t=' + third);
      await at(third);
      await page.goBack();
      await at(second);
      await page.goForward();
      await at(third);
      await jump('t=0');
      await at(0);

      await page.locator('.film-chapters a').nth(1).click();
      await at(second);
      assert.equal(new URL(page.url()).hash, '#t=' + second);

      // Read a source, then come back. The film has moved on and must stay there.
      await page.evaluate(time => { document.getElementById('film').currentTime = time; }, third + 1);
      await page.locator('.film-article a[href^="#source"]').first().click();
      await page.waitForFunction(() => location.hash.startsWith('#source'));
      await page.goBack();
      await page.waitForFunction(hash => location.hash === hash, '#t=' + second);
      await page.evaluate(() => new Promise(done => setTimeout(done, 100)));
      await at(third + 1);
      await page.goBack();
      await at(third);

      // Two times with a source link between them.
      await jump('source-1');
      await jump('t=' + second);
      await at(second);
      await page.goBack();
      await page.goBack();
      await at(third);

      assert.equal(await page.locator('#film').getAttribute('controls'), '');
      assert.deepEqual(errors, [], lang);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
