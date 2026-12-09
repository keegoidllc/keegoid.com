(() => {
  const panel = document.querySelector('.gfit-preview');
  if (!panel) return;
  const choices = panel.querySelector('#gfit-choices');
  const quantity = panel.querySelector('#gfit-computers');
  const monthly = panel.querySelector('#gfit-monthly');
  const yearly = panel.querySelector('#gfit-yearly');
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const contact = panel.querySelector('#gfit-contact');
  const info = panel.querySelector('.gfit-info');
  const toggle = info.querySelector('button');
  let pinned = false;
  let hover = false;
  let focus = false;
  let dismissed = false;
  function updateEstimate() {
    const plan = choices.querySelector('input:checked');
    const count = Number(quantity.value);
    const monthTotal = Number(plan.dataset.amount) * count;
    const annualTotal = monthTotal * Number(choices.dataset.annualMonths);
    monthly.textContent = dollars.format(monthTotal) + ' / month';
    yearly.textContent = 'Or ' + dollars.format(annualTotal) + '/year · save ' + dollars.format(monthTotal * 12 - annualTotal);
    const selection = plan.value + ' · ' + count + (count === 1 ? ' computer' : ' computers');
    contact.href = 'mailto:support@keegoid.com?subject=Guilt-Free%20IT%20setup&body=' +
      encodeURIComponent('Hi Keegan, I’m interested in Guilt-Free IT for: ' + selection + '.');
  }
  function renderInfo() {
    toggle.setAttribute('aria-expanded', String(!dismissed && (pinned || hover || focus)));
  }
  info.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse') return;
    hover = true;
    dismissed = false;
    renderInfo();
  });
  info.addEventListener('pointerleave', () => { hover = false; renderInfo(); });
  toggle.addEventListener('focus', () => {
    focus = toggle.matches(':focus-visible');
    if (focus) dismissed = false;
    renderInfo();
  });
  toggle.addEventListener('blur', () => { focus = false; pinned = false; renderInfo(); });
  toggle.addEventListener('click', () => {
    pinned = !pinned;
    dismissed = !pinned;
    renderInfo();
  });
  document.addEventListener('pointerdown', e => {
    if (info.contains(e.target)) return;
    pinned = false;
    dismissed = true;
    renderInfo();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
    pinned = false;
    dismissed = true;
    renderInfo();
  });
  choices.addEventListener('change', updateEstimate);
  window.addEventListener('pageshow', updateEstimate);
  updateEstimate();
  choices.hidden = false;
  panel.querySelector('#gfit-estimate').hidden = false;
  panel.querySelector('#gfit-tax').hidden = false;
  panel.querySelector('#gfit-fallback').hidden = true;
})();
