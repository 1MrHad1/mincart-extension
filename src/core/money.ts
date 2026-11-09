/**
 * Money is an integer in minor units, paise for rupees. Never a float.
 *
 * A float cannot hold 0.1, so a handful of additions drift and a total that
 * should be 3499.00 comes out 3498.9999999999995. The solver also needs exact
 * equality to decide whether a subtotal lands on a threshold, and you cannot
 * ask that question of a float.
 *
 * Shopify is inconsistent about this and it matters: /cart.js returns integer
 * minor units already (189900), while /products.json returns a decimal string
 * ("1899.00"). Reading one as the other is a factor of a hundred wrong, so
 * each has its own parse below rather than one that guesses.
 */

/** Parses "1899.00", the shape /products.json uses. */
export function parseDecimalMinor(value: string | number): number {
  const text = String(value).trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return NaN;
  const whole = Number(match[1]);
  const frac = (match[2] ?? '0').padEnd(2, '0');
  return whole * 100 + Number(frac);
}

/** Already minor units, the shape /cart.js uses. Guards against a float. */
export function asMinor(value: number): number {
  return Math.round(value);
}

/** Groups the Indian way: 1,23,456 rather than 123,456. */
export function formatMinor(minor: number, currency = '₹'): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const whole = groupIndian(Math.floor(abs / 100));
  const frac = abs % 100;
  const tail = frac === 0 ? '' : `.${String(frac).padStart(2, '0')}`;
  return `${sign}${currency}${whole}${tail}`;
}

function groupIndian(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  let head = s.slice(0, -3);
  const parts: string[] = [];
  while (head.length > 2) {
    parts.unshift(head.slice(-2));
    head = head.slice(0, -2);
  }
  if (head) parts.unshift(head);
  return `${parts.join(',')},${last3}`;
}

/** Reads what someone types into a threshold field: "3499", "₹3,499", "3499.00". */
export function parseTyped(input: string): number | null {
  const cleaned = input.replace(/[,\s₹]/g, '');
  if (!cleaned) return null;
  const minor = parseDecimalMinor(cleaned);
  return Number.isFinite(minor) ? minor : null;
}
