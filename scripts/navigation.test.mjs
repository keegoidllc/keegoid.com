import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const output = resolve(process.env.KEEGOID_PUBLIC_DIR || fileURLToPath(new URL('../public/', import.meta.url)));
const origin = 'https://keegoid.com';
const locales = [
  { home: '/', service: '/services/backups/', account: '/account/', alternate: '/es/cuenta/' },
  { home: '/es/', service: '/es/servicios/copias-de-seguridad/', account: '/es/cuenta/', alternate: '/account/' },
];

async function localPage(browser, javaScriptEnabled) {
  const page = await browser.newPage({
    javaScriptEnabled, offline: true, serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(5000);
  // Even account and service pages use only the supplied Hugo build.
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    return route.fulfill({ path: resolve(output, '.' + file) });
  });
  return page;
}

async function checkBar(page, path, width) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto(origin + path);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const bar = page.locator('.site-top nav');
  const label = path + ' at ' + width;
  for (const name of ['brand', 'pricing', 'account', 'language']) {
    const link = bar.locator('a.' + name);
    assert.ok(await link.isVisible(), name + ' hidden on ' + label);
    assert.equal(await link.evaluate(a => !!a.closest('#site-menu')), false, label);
  }
  assert.ok(await bar.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
    document.documentElement.scrollWidth <= innerWidth + 1), 'Header overflow on ' + label);
  assert.ok(await bar.evaluate(el => {
    const top = el.querySelector('.brand').getBoundingClientRect().top;
    return [...el.querySelectorAll(':scope > a, :scope > button')].every(link =>
      !link.offsetWidth || Math.abs(link.getBoundingClientRect().top - top) < 8);
  }), 'Header wrapped onto a second row on ' + label);
  assert.equal(await bar.locator('.nav-trigger').isVisible(), width <= 990, label);
  assert.equal(await bar.locator('#site-menu').isVisible(), width > 990, label);
  return bar;
}

async function openTopics(bar) {
  const trigger = bar.locator('.nav-trigger');
  if (await trigger.isVisible()) await trigger.press('Enter');
  const menu = bar.locator('#site-menu');
  await menu.waitFor({ state: 'visible' });
  if (await trigger.isVisible()) {
    assert.ok(await menu.evaluate(el => {
      const panel = el.getBoundingClientRect();
      const button = document.querySelector('.nav-trigger').getBoundingClientRect();
      return panel.top >= button.bottom && panel.bottom <= innerHeight;
    }), 'Mobile menu must open below its trigger and within the screen');
  }
}

test('Shared navigation supports keyboard use, same-page jumps and script-free accounts', {
  skip: process.env.KEEGOID_VERIFY_LAYOUT !== '1',
}, async () => {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await localPage(browser, true);
    const fallback = await localPage(browser, false);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const { home, service, account, alternate } of locales) {
      for (const width of [1280, 390, 320]) {
        const label = home + ' at ' + width;
        const bar = await checkBar(page, home, width);
        await page.keyboard.press('Tab');
        assert.ok(await page.evaluate(() => {
          const el = document.activeElement;
          const box = el.getBoundingClientRect();
          return el.matches('.skip') && document.elementFromPoint(box.left + 5, box.top + 5) === el;
        }), 'Skip link obscured on ' + label);
        if (width <= 990) {
          for (const name of ['brand', 'pricing', 'account', 'language', 'nav-trigger']) {
            await page.keyboard.press('Tab');
            assert.ok(await bar.locator('.' + name + ':focus').count(), 'Order of ' + name + ' on ' + label);
          }
          await openTopics(bar);
          await bar.locator('.mail').press('Tab');
          await bar.locator('#site-menu').waitFor({ state: 'hidden' });
        }
        await openTopics(bar);
        const business = bar.locator('#menu-business summary');
        await business.press('Enter');
        await page.keyboard.press('Tab');
        assert.ok(await bar.locator('#menu-business a').first().evaluate(a => a === document.activeElement), label);
        await page.keyboard.press('Escape');
        assert.ok(await business.evaluate(el => el === document.activeElement && !el.parentNode.open), label);
        await business.press('Enter');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        assert.ok(await bar.locator('#menu-business .nav-try').evaluate(a => a === document.activeElement), label);
        await page.keyboard.press('Enter');
        await page.waitForURL(origin + home + '#delegation');
        await page.locator('#delegation:focus').waitFor();
        assert.ok(await page.evaluate(() => {
          const pricing = document.querySelector('header .pricing').getBoundingClientRect();
          return pricing.top >= 0 && pricing.bottom <= document.querySelector('#delegation').getBoundingClientRect().top;
        }), 'Sticky header should preserve the destination on ' + label);
        assert.equal(await bar.locator('details[open]').count(), 0, label);
        assert.equal(await bar.locator('#site-menu').isVisible(), width > 990, label);

        // Inspect the final links locally. Never open Stripe or a mail client in this test.
        const english = home === '/';
        const pricing = english ? '/pricing/' : '/es/precios/';
        const consulting = english ? '/ai/' : '/es/ia/';
        for (const path of [home, pricing, consulting]) {
          if (path === pricing) {
            await bar.locator('.pricing').click();
            await page.waitForURL(origin + pricing);
            const actions = page.locator('.guide-row :is(a[download], a.guide-alert)');
            assert.equal(await actions.count(), 6, pricing);
            assert.ok(await actions.evaluateAll(links => links.every(a => {
              const box = a.getBoundingClientRect();
              return box.height > 0 && box.left >= 0 && box.right <= innerWidth &&
                a.scrollWidth <= a.clientWidth + 1 && a.tabIndex >= 0;
            })), 'Hidden or clipped guide actions on ' + pricing + ' at ' + width);
          }
          if (path === consulting) {
            await openTopics(bar);
            await business.click();
            await bar.locator('#menu-business a[href="' + consulting + '"]').click();
            await page.waitForURL(origin + consulting);
          }
          const shortcuts = page.locator('main a.service-shortcut');
          const context = path + ' at ' + width;
          assert.equal(await shortcuts.filter({ visible: true }).count(), path === pricing ? 5 : 3, context);
          assert.equal(await page.locator('main a.service-shortcut.is-payment:visible').count(), english ? 2 : 0, context);
          assert.ok(await shortcuts.evaluateAll(items => items.every(a => {
            const box = a.getBoundingClientRect();
            return !a.closest('details') && box.left >= 0 && box.right <= innerWidth &&
              a.scrollWidth <= a.clientWidth + 1;
          })), 'Hidden or clipped service actions on ' + context);
        }

        for (const slug of ['daily', 'front-desk', 'show-sell']) {
          const path = home + slug + '/';
          await checkBar(page, path, width);
          const files = page.locator('main a[download]');
          assert.equal(await files.count(), slug === 'daily' ? 1 : 2, path);
          const fields = page.locator('#guide-notice input:visible');
          assert.equal(await fields.count(), 1, path);
          assert.equal(await fields.getAttribute('type'), 'email', path);
          assert.ok(await fields.isEditable(), path);
          const contact = page.locator('.guide-actions :is(#guide-email, .guide-notice, .guide-inquiry)');
          const boxes = await contact.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().top));
          assert.equal(boxes.length, 3, path);
          if (width > 1000) assert.equal(new Set(boxes).size, 1, path);
          if (width <= 680) assert.ok(boxes[0] < boxes[1] && boxes[1] < boxes[2], path);
          assert.ok(await page.locator('main a[download], .guide-inquiry, .guide-notice, #guide-email').evaluateAll(links =>
            links.every(link => {
              const box = link.getBoundingClientRect();
              return box.height >= 44 && box.left >= 0 && box.right <= innerWidth &&
                link.scrollWidth <= link.clientWidth + 1 && link.tabIndex >= 0;
            })), 'Guide action clipped on ' + path + ' at ' + width);
          assert.ok(await page.locator('.guide-paper img').evaluate(img => img.naturalWidth > 0), path);
        }
        await checkBar(page, service, width);
        await openTopics(bar);
        for (const group of ['living', 'business', 'help', 'more']) {
          const panel = bar.locator('#menu-' + group);
          await panel.locator('summary').click();
          assert.equal(await bar.locator('details[open]').count(), 1, label);
          const links = panel.locator('a:visible');
          assert.ok(await links.count(), group + ' on ' + label);
          assert.ok(await links.evaluateAll(items => items.every(a => {
            const rect = a.getBoundingClientRect();
            return rect.left >= 0 && rect.right <= innerWidth && a.scrollWidth <= a.clientWidth + 1;
          })), 'Clipped links in ' + group + ' on ' + label);
        }
        // Click the empty outer margin, away from the desktop dropdown.
        await page.mouse.click(2, 12);
        assert.equal(await bar.locator('details[open]').count(), 0, label);
        await bar.locator('.account').click();
        await page.waitForURL(origin + account);
        assert.equal(await page.locator('script').count(), 0);
        await bar.locator('.language').click();
        await page.waitForURL(origin + alternate);

        const plain = await checkBar(fallback, account, width);
        await openTopics(plain);
        await plain.locator('#menu-business summary').press('Enter');
        await plain.locator('#menu-business .nav-try').click();
        await fallback.waitForURL(origin + home + '#delegation');
        assert.ok(await fallback.locator('#delegation').isVisible(), label);
      }
      // Exercise the narrow spaces between the phone and tablet breakpoints.
      for (const width of [406, 425, 541, 631, 991]) await checkBar(page, service, width);
      const bar = await checkBar(page, home, 390);
      await openTopics(bar);
      await bar.locator('#menu-more summary').click();
      await page.setViewportSize({ width: 1280, height: 844 });
      await bar.locator('details[open]').waitFor({ state: 'detached' });
      assert.ok(await bar.locator('#site-menu').isVisible());
      await page.setViewportSize({ width: 390, height: 844 });
      await bar.locator('#site-menu').waitFor({ state: 'hidden' });
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Guide notices preserve the address on error and confirm only a successful save', {
  skip: process.env.KEEGOID_VERIFY_LAYOUT !== '1',
}, async () => {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await localPage(browser, true);
    const email = 'reader+guide@example.org';
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const { home } of locales) {
      await page.goto(origin + home + 'show-sell/');
      const input = page.locator('#guide-email');
      const button = page.locator('button.guide-notice');
      const status = page.locator('#guide-status');
      await input.fill(email);
      const lang = home === '/' ? 'en' : 'es';
      for (const response of [
        { status: 503, json: { ok: false } },
        { status: 200, contentType: 'text/html', body: 'Offline' },
        { status: 200, json: { ok: true } },
      ]) {
        const pending = Promise.withResolvers();
        await page.route(origin + '/api/guide-notices', route => pending.resolve(route), { times: 1 });
        await button.click();
        await page.locator('#guide-status[data-state="pending"]').waitFor();
        const route = await pending.promise;
        assert.ok(await button.isDisabled());
        const request = route.request();
        assert.equal(request.method(), 'POST');
        assert.equal(request.headers().accept, 'application/json');
        assert.deepEqual(Object.fromEntries(new URLSearchParams(request.postData())), {
          guide: 'show-sell', email, lang, website: '',
        });
        await route.fulfill(response);
        const saved = response.json?.ok === true;
        await page.locator('#guide-status[data-state="' + (saved ? 'success' : 'error') + '"]').waitFor();
        assert.ok(await button.isEnabled());
        assert.ok(await input.isEditable());
        assert.equal(await input.inputValue(), saved ? '' : email);
        assert.ok(!(await status.innerText()).includes(email));
        if (saved) assert.match(await status.innerText(), lang === 'en' ? /Request received/ : /Solicitud recibida/);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
