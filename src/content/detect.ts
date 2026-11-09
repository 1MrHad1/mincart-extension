import { parseDecimalMinor } from '../core/money.js';
import type { Coupon } from '../core/coupon.js';

/**
 * Reads the store's own offer messaging off the page.
 *
 * This is a convenience, never the source of truth. Stores write their offers
 * in prose, in a banner image, in a carousel that has already rotated past,
 * and sometimes not at all. So whatever comes out of here lands in an
 * editable field with the shopper looking at it, and a wrong guess costs one
 * correction rather than a wrong answer.
 *
 * The ordering matters: the most specific phrasings are tried first, because
 * "above 3499" is a threshold and a bare "3499" on the page is probably a
 * price.
 */

export interface Suggestion {
  coupon: Coupon;
  /** The sentence it came from, shown so the shopper can judge it. */
  evidence: string;
}

const MONEY = String.raw`(?:₹|rs\.?|inr)?\s*([\d][\d,]{2,})`;

const THRESHOLD_PATTERNS: RegExp[] = [
  new RegExp(
    String.raw`(?:above|over|across|on orders? (?:above|over|of)|min(?:imum)?(?:\s+(?:order|cart|purchase))?(?:\s+value)?(?:\s+of)?)\s*${MONEY}`,
    'i',
  ),
  new RegExp(String.raw`${MONEY}\s*(?:&|and)?\s*(?:above|over|\+)`, 'i'),
  new RegExp(String.raw`shop\s+(?:for\s+)?${MONEY}`, 'i'),
];

const PERCENT = /(\d{1,2})\s*%\s*off/i;
const FLAT = new RegExp(String.raw`flat\s*${MONEY}\s*off`, 'i');
const CAP = new RegExp(String.raw`up\s*to\s*${MONEY}`, 'i');
const CODE = /\b(?:use\s+)?code[:\s]+([A-Z0-9][A-Z0-9_-]{2,19})\b/;

/** Sentences worth reading: short, and containing something offer shaped. */
function candidateSentences(): string[] {
  const text = document.body?.innerText ?? '';
  return text
    .split(/[\n.!|•]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8 && s.length < 180)
    .filter((s) => /off|discount|code|above|minimum|min\.|flat|save/i.test(s))
    .slice(0, 400);
}

export function detectOffers(): Suggestion[] {
  const found: Suggestion[] = [];
  const seen = new Set<string>();

  for (const sentence of candidateSentences()) {
    const thresholdMinor = firstThreshold(sentence);
    if (thresholdMinor === null) continue;

    const percentMatch = PERCENT.exec(sentence);
    const flatMatch = FLAT.exec(sentence);
    if (!percentMatch && !flatMatch) continue;

    const capMatch = CAP.exec(sentence);
    const codeMatch = CODE.exec(sentence.toUpperCase());

    const coupon: Coupon = percentMatch
      ? {
          code: codeMatch?.[1] ?? 'OFFER',
          thresholdMinor,
          kind: 'percent',
          percent: Number(percentMatch[1]),
          ...(capMatch ? { capMinor: money(capMatch[1]!) } : {}),
        }
      : {
          code: codeMatch?.[1] ?? 'OFFER',
          thresholdMinor,
          kind: 'flat',
          flatMinor: money(flatMatch![1]!),
        };

    // A "discount" worth more than the threshold is a misread, not an offer.
    const value = coupon.kind === 'flat' ? (coupon.flatMinor ?? 0) : 0;
    if (value >= thresholdMinor) continue;
    if (coupon.kind === 'percent' && (coupon.percent ?? 0) > 90) continue;

    const key = `${coupon.kind}:${coupon.thresholdMinor}:${coupon.percent ?? coupon.flatMinor}`;
    if (seen.has(key)) continue;
    seen.add(key);

    found.push({ coupon, evidence: sentence });
    if (found.length >= 6) break;
  }

  return found;
}

function firstThreshold(sentence: string): number | null {
  for (const pattern of THRESHOLD_PATTERNS) {
    const match = pattern.exec(sentence);
    if (match?.[1]) {
      const minor = money(match[1]);
      // Below a hundred rupees it is a percentage or a count, not a minimum.
      if (minor >= 10_000) return minor;
    }
  }
  return null;
}

function money(raw: string): number {
  return parseDecimalMinor(raw.replace(/,/g, ''));
}
