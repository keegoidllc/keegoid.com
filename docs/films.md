# Adding a film

Each film has an English version and a Spanish version, with spoken audio, on-screen words and a page in each language. The template builds the player, chapters, transcript, sources and the list on Keegoid Daily. Use `find-the-door` as the example.

## Files

Pick a short name, such as `find-the-door`, and use it everywhere.

| File | What it holds |
| --- | --- |
| `content/films/<name>.md` | English page: title, question, chapters, sources and article |
| `content/films/<name>.es.md` | Spanish page. `slug` sets its address under `/es/cortos/` |
| `assets/films/<name>/en/` | Files for the English film |
| `assets/films/<name>/es/` | Files for the Spanish film |

Both film folders hold the same four files, timed to that film:

| File | What it holds |
| --- | --- |
| `captions.en.vtt` and `captions.es.vtt` | Subtitles in both languages, with the same speakers. They start switched off; viewers turn them on in the player |
| `screen.vtt` | Words shown in the picture, for the transcript |
| `poster.jpg` | Opening picture, 16:9, at least 1280 pixels wide |

The film itself is too large for Cloudflare Pages. It goes on the host set in `film_host` in `hugo.toml`.

## Page settings

- `video` is the file name on the film host: `<name>-1080p.mp4` for the English film and `<name>-es-1080p.mp4` for the Spanish one. Browsers and Cloudflare keep copies, so give a new cut a new name.
- `video`, `seconds` and `chapters` belong to that page's film, so they differ between the two pages. Both need the same number of chapters, starting at 0.
- `themes` never appears on the site. It's there to help choose the order of the shorts and find films that build on each other.
- `film_guide = "daily"` lists the film on Keegoid Daily and Longevity, Reconsidered. The newest `date` comes first. Give each film its own date and time, the same on both pages. Hugo leaves out a page whose date is still in the future, so build the site again after that date.
- `{{< cite id >}}` links a sentence to a source. List a source only if the article cites it.
- `{{< counts id >}}` draws a group of people as circles, from `[counts.id]`.

## Publishing

Both pages stay off the site while they say `draft = true`. To see them on your own computer, run `hugo server -D --renderToMemory`. The last flag keeps drafts out of `public/`. The film itself plays only once it's uploaded and `film_host` is set.

1. Upload both films and open each public address to check that it plays and that you can skip ahead.
2. Set `film_host` if this is the first film. The build stops if it's empty.
3. Change `draft` to `false` on both pages.
4. Run `hugo`, then `node --test scripts/*.test.mjs`. The tests check both languages, the reading speed of translated subtitles, sources and links.
