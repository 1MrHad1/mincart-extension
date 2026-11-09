import { strict as assert } from 'node:assert';
import { test, describe } from 'node:test';

import { solveFills } from '../src/core/solver.js';
import { discountOn, payableOn, type Coupon } from '../src/core/coupon.js';
import { parseDecimalMinor, formatMinor, parseTyped } from '../src/core/money.js';

/** Rupees to paise, for readable tests. */
const R = (n: number) => n * 100;

/** The real Snitch price ladder, read off their catalogue. */
const SNITCH = [
  999, 1099, 1199, 1299, 1399, 1499, 1599, 1699, 1799, 1899, 1999, 2099,
  2199, 2299, 2399, 2499, 2599, 2799, 2999, 3299, 3499, 3999, 4499, 4999,
].map(R);

describe('clearing the threshold', () => {
  test('lands exactly on it when the ladder allows', () => {
    const [best] = solveFills({ gapMinor: R(3499), pricesMinor: SNITCH });
    assert.equal(best!.totalMinor, R(3499), 'one 3499 item is an exact hit');
    assert.equal(best!.overshootMinor, 0);
    assert.equal(best!.count, 1);
  });

  test('beats filling greedily from the dearest item down', () => {
    // Cart is short by 3,598. Greedy takes the 4,999 and overshoots by 1,401.
    const gap = R(3598);
    const [best] = solveFills({ gapMinor: gap, pricesMinor: SNITCH });
    assert.equal(best!.totalMinor, R(3598), '1899 + 1699 is exact');
    assert.equal(best!.count, 2);
    assert.ok(best!.totalMinor < greedyFill(gap, SNITCH)!);
  });

  test('overshoots as little as the ladder permits when exact is impossible', () => {
    // Nothing in the ladder combines to 1,050, the floor is 1,099.
    const [best] = solveFills({ gapMinor: R(1050), pricesMinor: SNITCH });
    assert.equal(best!.totalMinor, R(1099));
    assert.equal(best!.overshootMinor, R(49));
  });

  test('hands back alternatives, each dearer than the last', () => {
    const plans = solveFills({
      gapMinor: R(3000),
      pricesMinor: SNITCH,
      alternatives: 4,
    });
    assert.equal(plans.length, 4);
    for (let i = 1; i < plans.length; i++) {
      assert.ok(
        plans[i]!.totalMinor > plans[i - 1]!.totalMinor,
        'each alternative costs more than the one before it',
      );
    }
    assert.ok(plans.every((p) => p.totalMinor >= R(3000)));
  });

  test('respects how many of one price anyone would actually buy', () => {
    const [best] = solveFills({
      gapMinor: R(3996),
      pricesMinor: [R(999)],
      maxPerPrice: 3,
    });
    assert.equal(best, undefined, 'four of the same item is over the limit');
  });

  test('gives up rather than padding past the item limit', () => {
    const plans = solveFills({
      gapMinor: R(50000),
      pricesMinor: SNITCH,
      maxItems: 4,
    });
    assert.equal(plans.length, 0);
  });

  test('an already qualifying cart needs nothing added', () => {
    const [best] = solveFills({ gapMinor: 0, pricesMinor: SNITCH });
    assert.equal(best!.totalMinor, 0);
    assert.equal(best!.slots.length, 0);
  });

  test('copes with prices that share no common factor', () => {
    const [best] = solveFills({
      gapMinor: 100_000,
      pricesMinor: [33_333, 25_001, 7],
    });
    assert.ok(best!.totalMinor >= 100_000);
  });
});

describe('cross-checked against brute force', () => {
  test('finds the true cheapest on a thousand random ladders', () => {
    let rng = 20261109;
    const rand = (n: number) => {
      rng = (rng * 1103515245 + 12345) & 0x7fffffff;
      return rng % n;
    };

    let solvable = 0;
    for (let trial = 0; trial < 1000; trial++) {
      const count = 2 + rand(5);
      const prices = Array.from({ length: count }, () => R(1 + rand(60)));
      const gap = R(10 + rand(260));
      const maxPerPrice = 1 + rand(3);
      const maxItems = 2 + rand(5);

      const [best] = solveFills({
        gapMinor: gap,
        pricesMinor: prices,
        maxPerPrice,
        maxItems,
        alternatives: 1,
      });
      const truth = brute([...new Set(prices)], gap, maxPerPrice, maxItems);

      const where = `prices ${prices} gap ${gap} perPrice ${maxPerPrice} items ${maxItems}`;

      if (truth === null) {
        assert.equal(best, undefined, `nothing reaches it: ${where}`);
        continue;
      }
      assert.ok(best, `brute force reached ${truth}, solver gave up: ${where}`);
      assert.equal(best.totalMinor, truth, where);

      // The plan has to be a real plan: it must add up to the number it
      // claims and never use more of one price than allowed.
      const sum = best.slots.reduce((a, s) => a + s.priceMinor * s.qty, 0);
      assert.equal(sum, best.totalMinor, `plan does not add up: ${where}`);
      assert.ok(best.slots.every((s) => s.qty <= maxPerPrice), where);
      assert.ok(best.count <= maxItems, where);
      solvable++;
    }
    assert.ok(solvable > 500, 'most trials should be solvable');
  });
});

describe('the discount itself', () => {
  const twenty: Coupon = {
    code: 'SAVE20',
    thresholdMinor: R(3499),
    kind: 'percent',
    percent: 20,
  };

  test('does not apply below the threshold', () => {
    assert.equal(discountOn(twenty, R(3498)), 0);
    assert.equal(discountOn(twenty, R(3499)), R(699.8) / 1);
  });

  test('a cap stops it growing', () => {
    const capped: Coupon = { ...twenty, capMinor: R(500) };
    assert.equal(discountOn(capped, R(3499)), R(500));
    assert.equal(discountOn(capped, R(10000)), R(500));
  });

  test('paying more never leaves you better off, which is why cheapest wins', () => {
    // This is the property the whole solver rests on. If it were false, the
    // answer would not be "the smallest qualifying cart".
    let previous = -1;
    for (let subtotal = R(3499); subtotal <= R(20000); subtotal += R(1)) {
      const pay = payableOn(twenty, subtotal);
      assert.ok(pay > previous, `payable fell at ${subtotal}`);
      previous = pay;
    }
  });
});

describe('money', () => {
  test('reads the shape /products.json uses', () => {
    assert.equal(parseDecimalMinor('1899.00'), 189900);
    assert.equal(parseDecimalMinor('999'), 99900);
    assert.equal(parseDecimalMinor('1899.5'), 189950);
  });

  test('groups the Indian way', () => {
    assert.equal(formatMinor(349900), '₹3,499');
    assert.equal(formatMinor(12345600), '₹1,23,456');
    assert.equal(formatMinor(189950), '₹1,899.50');
  });

  test('reads what people type', () => {
    assert.equal(parseTyped('₹3,499'), 349900);
    assert.equal(parseTyped('3499'), 349900);
    assert.equal(parseTyped('nonsense'), null);
  });
});

/** How a person fills a cart by hand, and how a naive version does it. */
function greedyFill(gap: number, prices: number[]): number | null {
  const sorted = [...prices].sort((a, b) => b - a);
  let sum = 0;
  let guard = 0;
  while (sum < gap && guard++ < 50) {
    const fits = sorted.filter((p) => sum + p <= gap);
    const pick = fits.length > 0 ? fits[0]! : sorted[sorted.length - 1]!;
    sum += pick;
  }
  return sum >= gap ? sum : null;
}

/** Every allowed combination, tried. Too slow for the page, right for a test. */
function brute(
  prices: number[],
  gap: number,
  maxPerPrice: number,
  maxItems: number,
): number | null {
  let best: number | null = null;
  const walk = (i: number, sum: number, items: number) => {
    if (items > maxItems) return;
    if (sum >= gap) {
      if (best === null || sum < best) best = sum;
      return;
    }
    if (i === prices.length) return;
    for (let q = 0; q <= maxPerPrice; q++) {
      walk(i + 1, sum + prices[i]! * q, items + q);
    }
  };
  walk(0, 0, 0);
  return best;
}
