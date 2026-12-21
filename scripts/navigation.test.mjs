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
  for (const name of ['brand', 'account', 'language']) {
    const link = bar.locator('a.' + name);
    assert.ok(await link.isVisible(), name + ' hidden on ' + label);
    assert.equal(await link.evaluate(a => !!a.closest('#site-menu')), false, label);
  }
  assert.ok(await bar.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
    document.documentElement.scrollWidth <= innerWidth + 1), 'Header overflow on ' + label);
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
          for (const name of ['brand', 'account', 'language', 'nav-trigger']) {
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
        assert.ok(await bar.locator('.nav-try').evaluate(a => a === document.activeElement), label);
        await page.keyboard.press('Enter');
        await page.waitForURL(origin + home + '#delegation');
        await page.locator('#delegation:focus').waitFor();
        assert.equal(await bar.locator('details[open]').count(), 0, label);
        assert.equal(await bar.locator('#site-menu').isVisible(), width > 990, label);

        await checkBar(page, service, width);
        await openTopics(bar);
        for (const group of ['living', 'business', 'more']) {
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
        await plain.locator('.nav-try').click();
        await fallback.waitForURL(origin + home + '#delegation');
        assert.ok(await fallback.locator('#delegation').isVisible(), label);
      }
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
