// Chapter and transcript links go to the player in plain HTML. Here they also seek, and the address
// keeps the time, so a chapter can be shared.
(() => {
  const film = document.getElementById('film');
  const start = document.querySelector('.film-play');
  const links = [...document.querySelectorAll('a[data-at]')];
  const chapters = links.filter(link => link.closest('.film-chapters'));

  // Each shared time in the browser history gets its own id. The film follows whichever is open.
  let entry;
  function remember(hash) {
    entry = Math.random();
    history.replaceState({ film: entry }, '', hash);
  }

  function mark() {
    const now = film.currentTime + .05;
    const current = film.currentTime || !film.paused
      ? chapters.filter(link => Number(link.dataset.at) <= now).at(-1) : null;
    for (const link of chapters) {
      if (link === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }

  function seek(at) {
    film.currentTime = at;
    const box = film.getBoundingClientRect();
    const header = document.querySelector('.site-top').getBoundingClientRect().bottom;
    if (box.top < header || box.bottom > innerHeight) film.scrollIntoView({ block: 'center' });
    mark();
  }

  for (const link of links) {
    link.hash = 't=' + link.dataset.at;
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      remember(link.hash);
      seek(Number(link.dataset.at));
      film.play().catch(() => {});
      film.focus({ preventScroll: true });
    });
  }

  start.hidden = false;
  start.addEventListener('click', () => {
    film.play().catch(() => {});
    film.focus({ preventScroll: true });
  });
  film.addEventListener('play', () => start.remove(), { once: true });

  function open() {
    const at = location.hash.match(/^#t=(\d+(?:\.\d+)?)$/)?.[1];
    // Coming back from a source link reopens the same entry, so the film stays where it is.
    if (!at || (entry && history.state?.film === entry)) return;
    remember(location.hash);
    seek(Number(at));
  }
  for (const name of ['timeupdate', 'seeked', 'play']) film.addEventListener(name, mark);
  open();
  addEventListener('hashchange', open);
})();
