// The HTML links, disclosure groups and mobile popover also work without JS.
(() => {
  const menu = document.getElementById('site-menu');
  const groups = [...menu.querySelectorAll('details')];
  function closeGroups(except) {
    for (const group of groups) {
      if (!group.contains(except)) group.open = false;
    }
  }
  function closeMenu() {
    closeGroups();
    if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
  }

  // Close the inner disclosure first, then let the browser dismiss the popover.
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const group = groups.find(item => item.open);
    if (!group) return;
    event.preventDefault();
    group.open = false;
    group.querySelector('summary').focus();
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target) && !event.target.matches('.nav-trigger')) closeMenu();
  });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || !menu.contains(link)) {
      closeGroups(event.target);
      return;
    }
    closeMenu();
    // Fragment links can leave keyboard focus in the now-collapsed menu.
    if (link.pathname === location.pathname && link.hash) {
      const target = document.getElementById(link.hash.slice(1));
      if (target) {
        target.tabIndex = -1;
        target.focus({preventScroll: true});
      }
    }
  });
  menu.addEventListener('toggle', event => {
    if (event.newState === 'closed') closeGroups();
  });
  matchMedia('(max-width: 990px)').addEventListener('change', closeMenu);
  window.addEventListener('pageshow', closeMenu);
})();
