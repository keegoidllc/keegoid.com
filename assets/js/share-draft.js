// Join the visitor's own answers and copy them. Nothing is sent or stored.
(() => {
  const draft = document.getElementById('share-draft');
  const status = document.getElementById('share-status');
  // An edit makes the last message out of date.
  draft.addEventListener('input', () => { status.textContent = ''; });
  draft.querySelector('button').addEventListener('click', async () => {
    const fields = [...draft.querySelectorAll('textarea')];
    const message = fields.map(field => field.value.trim()).filter(Boolean).join('\n\n');
    if (!message) {
      status.textContent = draft.dataset.empty;
      fields[0].focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(message);
      status.textContent = draft.dataset.copied;
    } catch {
      status.textContent = draft.dataset.blocked;
    }
  });
})();
