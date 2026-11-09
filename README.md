# MinCart

A Chrome extension that works out the cheapest cart which still unlocks a
store's coupon, and adds it.

Shops write offers against a minimum the catalogue cannot land on. "Spend
₹3,499, get 20% off" on a store whose shirts are ₹1,599 means you either
overshoot by several hundred rupees or lose the offer. MinCart reads your
real cart and the store's real catalogue, finds the combination that clears
the minimum by the smallest margin, and puts it in the cart for you.

**It works on any Shopify storefront.** Not through scraping: Shopify serves
`/cart.js`, `/products.json` and `/cart/add.js` to its own theme on every
store, so the extension reads actual numbers and writes to the actual cart. A
theme redesign breaks a scraper and does not touch these.

## Proved on a real store

Against snitch.co.in, a cart of ₹3,198 and a ₹3,499 minimum:

```
₹301 short. Cheapest ways to clear it, nearest first.

Add ₹399     ₹2,877.60    1 item, ₹98 over
             You get 1 more item and pay ₹320.40 less than the ₹3,198
             you would pay now.
```

It added the item and the live cart went to ₹3,597. The store has 37 distinct
prices and its floor is ₹399, with nothing between ₹301 and ₹399, so ₹399 is
the provable minimum.

## The part worth reading

`src/core/solver.ts`.

The naive approach is to add the dearest thing that still fits and repeat. It
overshoots: against ₹3,499 greedy takes a ₹2,499 jacket, then has to add a
₹1,499 shirt and lands on ₹3,998, when a ₹1,899 shirt and a ₹1,699 tee land on
₹3,598. Greedy cannot find that, because by the time it knows the jacket was a
mistake it has bought it.

So it builds a table: for every amount up to a little past the minimum, the
fewest items that add up to exactly that amount. Then it reads off the
cheapest amounts at or above the minimum. Bounded subset sum, exact answer.

Three things make it cheap enough to run on every keystroke:

- **It solves over distinct prices, not products.** Snitch lists 7,878
  available variants at 37 distinct prices. For the arithmetic two shirts at
  ₹1,599 are the same thing, so the table has one column per price. Which
  actual product fills each slot is a separate question, and a better one to
  put to the shopper than to a solver.
- **The objective collapses.** For every coupon type here, what you pay rises
  as the subtotal rises: a flat discount is constant, a percentage always
  takes less than the rupee it came from, a capped one stops growing. So
  spending more never helps, and the answer is simply the smallest qualifying
  subtotal. There is a test that asserts this property directly, because the
  whole solver rests on it.
- **The table is divided down** by the greatest common divisor of the prices.

### How it is proved

`test/solver.test.ts` generates a thousand random price ladders and solves
each twice, once with the table and once by enumerating every combination.
They have to agree on the exact total every time, and the returned plan has to
be a real plan: adding up to the number it claims, never using more of one
price than allowed.

`test/live/flow.mjs` is the other half. It opens a real store, puts real items
in a real cart, injects the shipped bundle, types in an offer, clicks add, and
checks the live cart actually cleared the minimum.

## Privacy

The extension requests `activeTab` and `scripting`. No host permissions, no
content scripts, no background listeners on your browsing. Nothing runs until
you click the toolbar button, and then only in that one tab. It has no server
and sends nothing anywhere: every request it makes goes to the store you are
already on.

## Running it

```bash
npm install
npm run check      # typecheck, tests, build
```

Then in Chrome: `chrome://extensions` → Developer mode → Load unpacked → pick
this folder. Open a Shopify store, put something in the cart, click the
MinCart icon.

```bash
node test/live/flow.mjs             # end to end against snitch.co.in
STORE=https://example.com node test/live/flow.mjs
```

## Where the offer comes from

Version one reads the store's own messaging and pre-fills a guess, which you
correct in one field. Stores write offers in prose, in banner images and in
carousels that have already rotated past, so detection is a convenience and
never the source of truth. A wrong guess costs one correction rather than a
wrong answer.

## What it does not do yet

- Non-Shopify stores. Everywhere else needs per-site adapters that break.
- Verify the code actually works. It models the discount from the rule you
  give it; it does not apply the code to check.
- Offers that exclude sale items or specific collections, which plenty do.
