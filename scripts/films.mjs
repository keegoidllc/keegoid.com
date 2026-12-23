// Read the film pages and their timed text, so the tests follow the content folder.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const folder = resolve(root, 'content/films');
const seconds = stamp => stamp.split(':').reduce((total, part) => total * 60 + Number(part), 0);

// A Windows checkout can end lines with CRLF.
const read = async path => (await readFile(path, 'utf8')).replaceAll('\r\n', '\n');

export async function cues(film, name) {
  const file = await read(resolve(root, 'assets/films', film, name));
  return file.trim().split(/\n\n+/).slice(1).map(block => {
    const lines = block.split('\n');
    const timing = lines.findIndex(line => line.includes(' --> '));
    const [start, end] = lines[timing].split(' --> ').map(seconds);
    const body = lines.slice(timing + 1).join('\n');
    return {
      start, end,
      speaker: body.match(/^([A-Z]+): /)?.[1],
      lines: body.split('\n'),
    };
  });
}

async function page(name) {
  const [, head, body] = (await read(resolve(folder, name))).split(/^\+\+\+$/m);
  const top = head.split(/^\[/m)[0];
  const value = key => top.match(new RegExp(`^${key} = "(.*)"$`, 'm'))?.[1];
  return {
    name, body, title: value('title'), slug: value('slug'), video: value('video'),
    guide: value('film_guide'), date: value('date') ?? top.match(/^date = (\S+)$/m)?.[1],
    draft: /^draft = true$/m.test(top),
    seconds: Number(top.match(/^seconds = (\d+)$/m)?.[1]),
    chapters: [...head.matchAll(/\bat = (\d+)/g)].map(match => Number(match[1])),
    sources: [...head.matchAll(/^id = "([^"]+)"$/gm)].map(match => match[1]),
    cited: [...body.matchAll(/\{\{<\s*cite\s+([^>]*?)\s*>\}\}/g)]
      .flatMap(match => match[1].replaceAll('"', '').split(/\s+/)),
  };
}

// Hugo leaves out drafts and pages dated in the future, so neither counts as published.
export async function films() {
  const names = (await readdir(folder)).filter(name => name.endsWith('.md') && !name.startsWith('_index'));
  for (const name of names.filter(name => name.endsWith('.es.md'))) {
    if (!names.includes(name.replace('.es.md', '.md'))) throw Error('No English page for ' + name);
  }
  return Promise.all(names.filter(name => !name.endsWith('.es.md')).map(async name => {
    const id = name.slice(0, -3);
    const [en, es] = await Promise.all([page(name), page(id + '.es.md')]);
    return {
      id, en, es, published: !en.draft && !es.draft && Date.parse(en.date) <= Date.now(),
      routes: { en: `/films/${en.slug ?? id}/`, es: `/es/cortos/${es.slug ?? id}/` },
    };
  }));
}

export const published = async guide => (await films())
  .filter(film => film.published && (!guide || film.en.guide === guide))
  .sort((a, b) => Date.parse(b.en.date) - Date.parse(a.en.date));
