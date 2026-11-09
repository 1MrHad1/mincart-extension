/**
 * The engine.
 *
 * The job: a store sells things at various prices, a code needs the cart to
 * reach some minimum, and the cart is short. Find the cheapest way to clear
 * the minimum.
 *
 * The naive answer is to add the dearest thing that still fits and repeat.
 * It overshoots. Against a 3,499 threshold on a menswear catalogue, greedy
 * takes a 2,499 jacket and then has to add a 1,499 shirt to land on 3,998,
 * when a 1,899 shirt and a 1,699 tee land on 3,598. Greedy cannot find that,
 * because by the time it knows the jacket was a mistake it has bought it.
 *
 * So this builds a table instead: for every amount up to a little past the
 * threshold, the fewest items that add up to exactly that amount. Then it
 * reads off the cheapest amounts at or above the threshold. Bounded subset
 * sum, exact answer, no heuristic.
 *
 * It solves over DISTINCT PRICES rather than over products, which is what
 * makes it cheap enough to run on every keystroke. A real store has hundreds
 * of products and a couple of dozen prices: Snitch lists 1,365 variants at 24
 * distinct prices. For the arithmetic two products at the same price are the
 * same thing, so the table has one column per price. Picking which actual
 * product fills each slot is a separate question, and a better one to put to
 * the shopper than to a solver.
 */

/** One reachable way to close the gap. */
export interface FillPlan {
  /** What the added items come to, in minor units. */
  totalMinor: number;
  /** How far past the threshold this lands. */
  overshootMinor: number;
  /** One entry per price band used. */
  slots: { priceMinor: number; qty: number }[];
  /** Total number of items added. */
  count: number;
}

export interface SolveOptions {
  /** How much more the cart needs, in minor units. */
  gapMinor: number;
  /** Distinct prices available, in minor units. Order does not matter. */
  pricesMinor: number[];
  /** How many items from one price band are tolerable. */
  maxPerPrice?: number;
  /** How many items in total are tolerable. */
  maxItems?: number;
  /** How many alternative plans to return, cheapest first. */
  alternatives?: number;
}

const UNREACHABLE = 1 << 30;

/** Guards against a pathological catalogue locking the page up. */
const MAX_CELLS = 4_000_000;

export function solveFills(options: SolveOptions): FillPlan[] {
  const {
    gapMinor,
    maxPerPrice = 3,
    maxItems = 6,
    alternatives = 4,
  } = options;

  if (gapMinor <= 0) {
    return [{ totalMinor: 0, overshootMinor: 0, slots: [], count: 0 }];
  }

  const prices = [...new Set(options.pricesMinor.filter((p) => p > 0))].sort(
    (a, b) => a - b,
  );
  if (prices.length === 0) return [];

  // Every reachable total is a multiple of the greatest common divisor of the
  // prices, so the table only needs a row per multiple. On a catalogue priced
  // in whole rupees that is a hundred times less work, and it costs one pass
  // to find out.
  const unit = prices.reduce((a, b) => gcd(a, b));
  const dearest = prices[prices.length - 1]!;

  // The cheapest total at or above the gap is always under the gap plus the
  // dearest single item: take the winning set, drop whatever pushed it over,
  // and what is left is still short. Room is left past that for the
  // alternatives, which by definition cost more than the cheapest one.
  const target = Math.ceil(gapMinor / unit);
  const headroom = Math.ceil(dearest / unit) + Math.ceil((dearest * 2) / unit);
  const ceiling = target + headroom;

  if ((ceiling + 1) * prices.length > MAX_CELLS) return [];

  const best = new Int32Array(ceiling + 1).fill(UNREACHABLE);
  best[0] = 0;

  // One row per price, holding how many of that price the best route to each
  // total uses. The rows are kept rather than collapsed into one array
  // because reconstruction walks back down them: with a single array a later
  // price can overwrite an earlier answer, and the trail then leads back
  // through a basket that no longer exists.
  const taken: Int16Array[] = prices.map(() => new Int16Array(ceiling + 1));

  for (let i = 0; i < prices.length; i++) {
    const step = prices[i]! / unit;
    const row = taken[i]!;
    const next = Int32Array.from(best);

    for (let sum = 0; sum <= ceiling; sum++) {
      const from = best[sum]!;
      if (from >= UNREACHABLE) continue;
      for (let qty = 1; qty <= maxPerPrice; qty++) {
        const reached = sum + step * qty;
        if (reached > ceiling) break;
        const items = from + qty;
        if (items > maxItems) break;
        if (items < next[reached]!) {
          next[reached] = items;
          row[reached] = qty;
        }
      }
    }
    best.set(next);
  }

  // Scan upward from the target. The first reachable total is the cheapest
  // way in; the next few are the alternatives, which matter because the
  // cheapest one might be made of things nobody wants.
  const plans: FillPlan[] = [];
  for (let sum = target; sum <= ceiling && plans.length < alternatives; sum++) {
    if (best[sum]! >= UNREACHABLE) continue;
    plans.push(reconstruct(sum, unit, prices, taken, gapMinor));
  }
  return plans;
}

function reconstruct(
  sumUnits: number,
  unit: number,
  prices: number[],
  taken: Int16Array[],
  gapMinor: number,
): FillPlan {
  const slots: { priceMinor: number; qty: number }[] = [];
  let sum = sumUnits;
  let count = 0;

  for (let i = prices.length - 1; i >= 0; i--) {
    const qty = taken[i]![sum]!;
    if (qty > 0) {
      slots.unshift({ priceMinor: prices[i]!, qty });
      count += qty;
      sum -= (prices[i]! / unit) * qty;
    }
  }

  const totalMinor = sumUnits * unit;
  return {
    totalMinor,
    overshootMinor: totalMinor - gapMinor,
    slots,
    count,
  };
}

function gcd(a: number, b: number): number {
  while (b !== 0) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}
