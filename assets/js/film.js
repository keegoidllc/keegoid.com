// Chapter and transcript links go to the player in plain HTML. Here they also seek, and the address
// keeps the time, so a chapter can be shared.
(() => {
  const film = document.getElementById('film');
  const start = document.querySelector('.film-play');
  const links = [...document.querySelectorAll('a[data-at]')];
  const handled = { film: true };
  const chapters = links.filter(link => link.closest('.film-chapters'));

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
      history.replaceState(handled, '', link.hash);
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

  const time = address => new URL(address).hash.match(/^#t=(\d+(?:\.\d+)?)$/)?.[1];
  function open(address) {
    const at = time(address);
    if (!at) return;
    history.replaceState(handled, '');
    seek(Number(at));
  }
  for (const name of ['timeupdate', 'seeked', 'play']) film.addEventListener(name, mark);
  open(location.href);
  // A new time in the address moves the film, and so does Back from one time to another. Coming
  // back from a source link returns to an entry already handled, so the film stays where it is.
  addEventListener('hashchange', event => {
    if (!history.state?.film || time(event.oldURL)) open(event.newURL);
  });
})();
