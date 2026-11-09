import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const STORE = process.env.STORE || 'https://snitch.co.in';
const bundle = readFileSync('dist/content.js', 'utf8');

const run = async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 950 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
  });
  const page = await context.newPage();
  await page.goto(STORE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3500);

  // What offer messaging is actually on this page?
  const offerish = await page.evaluate(() =>
    (document.body.innerText || '')
      .split(/[\n.!|•]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8 && s.length < 160)
      .filter((s) => /off|discount|code|above|minimum|min\.|flat|save|buy/i.test(s))
      .slice(0, 25),
  );
  console.log('--- offer-ish text on the page ---');
  offerish.forEach((s) => console.log('  ', s));

  const seeded = await page.evaluate(async () => {
    const { products } = await (await fetch('/products.json?limit=250&page=1')).json();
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
    await fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: picks.map((p) => ({ id: p.id, quantity: 1 })) }),
    });
    const cart = await (await fetch('/cart.js')).json();
    return { subtotal: cart.items_subtotal_price, count: cart.item_count };
  });
  console.log('\nseeded cart:', JSON.stringify(seeded));

  await page.addScriptTag({ content: bundle });
  await page.waitForTimeout(6000);

  // Type the offer in, the way a shopper would: spend 3499, get 20% off.
  const threshold = page.locator('.panel .field input').first();
  await threshold.fill('3499');
  await threshold.press('Tab');
  await page.waitForTimeout(600);
  const percent = page.locator('.panel .field input').nth(1);
  await percent.fill('20');
  await percent.press('Tab');
  await page.waitForTimeout(1200);

  const panelText = await page.evaluate(
    () => document.getElementById('mincart-root')?.shadowRoot?.querySelector('.panel')?.innerText ?? 'NO PANEL',
  );
  console.log('\n--- panel after setting the offer ---\n' + panelText);

  await page.screenshot({ path: 'test/live/flow.png', clip: { x: 1280 - 420, y: 0, width: 420, height: 950 } });

  // Now actually add what it suggested, and check the real cart cleared it.
  const before = await page.evaluate(async () => (await (await fetch('/cart.js')).json()).items_subtotal_price);
  await page.locator('.panel .btn').first().click();
  await page.waitForTimeout(5000);
  const after = await page.evaluate(async () => (await (await fetch('/cart.js')).json()).items_subtotal_price);

  console.log(`\ncart subtotal before: ${before / 100}`);
  console.log(`cart subtotal after:  ${after / 100}`);
  console.log(`cleared 3499:         ${after >= 349900}`);

  const final = await page.evaluate(
    () => document.getElementById('mincart-root')?.shadowRoot?.querySelector('.panel')?.innerText ?? 'NO PANEL',
  );
  console.log('\n--- panel after adding ---\n' + final);
  await page.screenshot({ path: 'test/live/added.png', clip: { x: 1280 - 420, y: 0, width: 420, height: 950 } });

  await context.close();
  await browser.close();
};

run().catch((e) => { console.error(e); process.exit(1); });
