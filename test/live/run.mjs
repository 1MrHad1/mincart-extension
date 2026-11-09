/**
 * Runs the real content bundle against a real store.
 *
 * The bundle touches no chrome.* API, so it behaves identically injected into
 * the page as it does loaded as an extension. That is deliberate: it means
 * the thing under test here is the thing that ships, not a stand-in.
 *
 * It adds items to a cart in a throwaway browser profile. That is what any
 * shopper does, it places no order and it costs the store nothing.
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const STORE = process.env.STORE || 'https://snitch.co.in';
const bundle = readFileSync('dist/content.js', 'utf8');

const run = async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
  });
  const page = await context.newPage();

  page.on('console', (m) => {
    if (m.type() === 'error') console.log('  page error:', m.text());
  });

  console.log('opening', STORE);
  await page.goto(STORE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);

  // Put something real in the cart so there is a gap to close.
  const seeded = await page.evaluate(async () => {
    const res = await fetch('/products.json?limit=250&page=1');
    const { products } = await res.json();
    const picks = [];
    for (const p of products) {
      for (const v of p.variants) {
        if (v.available && Number(v.price) >= 1400 && Number(v.price) <= 1600) {
          picks.push({ id: v.id, title: p.title, price: v.price });
          break;
        }
      }
      if (picks.length === 2) break;
    }
    const add = await fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: picks.map((p) => ({ id: p.id, quantity: 1 })) }),
    });
    const cart = await (await fetch('/cart.js')).json();
    return { ok: add.ok, picks, subtotal: cart.items_subtotal_price, count: cart.item_count };
  });
  console.log('  seeded cart:', JSON.stringify(seeded));

  console.log('injecting the bundle');
  await page.addScriptTag({ content: bundle });
  await page.waitForTimeout(6000);

  const panel = await page.evaluate(() => {
    const host = document.getElementById('mincart-root');
    if (!host || !host.shadowRoot) return null;
    return host.shadowRoot.querySelector('.panel')?.innerText ?? null;
  });

  console.log('\n--- panel ---\n' + (panel ?? 'PANEL DID NOT MOUNT'));

  await page.screenshot({ path: 'test/live/panel.png', clip: { x: 1280 - 420, y: 0, width: 420, height: 900 } });
  console.log('\nscreenshot: test/live/panel.png');

  await context.close();
  await browser.close();
};

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
