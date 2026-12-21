// The plain POST still works without this enhancement.
(() => {
  const form = document.getElementById('guide-notice');
  const email = document.getElementById('guide-email');
  const status = document.getElementById('guide-status');
  const button = form.querySelector('button[type=submit]');
  const es = form.elements.namedItem('lang').value === 'es';
  const messages = es ? {
    pending: 'Guardando tu solicitud…',
    success: 'Solicitud recibida. Te avisaremos cuando la guía esté disponible.',
    400: 'Revisa el correo electrónico e inténtalo de nuevo.',
    410: 'Ya no se aceptan solicitudes para esta guía.',
    429: 'Espera unos minutos antes de volver a intentarlo.',
    error: 'No pudimos confirmar tu solicitud. Inténtalo de nuevo más tarde.',
  } : {
    pending: 'Saving your request…',
    success: 'Request received. We’ll email you when the guide is ready.',
    400: 'Check your email address and try again.',
    410: 'Launch requests for this guide have closed.',
    429: 'Please wait a few minutes before trying again.',
    error: 'We couldn’t confirm your request. Please try again later.',
  };

  function show(state, message) {
    status.dataset.state = state;
    status.textContent = message;
  }
  email.addEventListener('input', () => show('', ''));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    email.readOnly = true;
    show('pending', messages.pending);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        mode: 'same-origin',
        redirect: 'error',
        headers: { Accept: 'application/json' },
        body: new URLSearchParams(new FormData(form)),
        signal: controller.signal,
      });
      if (response.status === 200 && (await response.json()).ok === true) {
        email.value = '';
        show('success', messages.success);
      } else {
        show('error', messages[response.status] || messages.error);
      }
    } catch {
      show('error', messages.error);
    } finally {
      clearTimeout(timer);
      email.readOnly = false;
      button.disabled = false;
    }
  });
})();
