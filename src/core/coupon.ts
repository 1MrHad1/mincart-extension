import { formatMinor } from './money.js';

export type CouponKind = 'flat' | 'percent';

export interface Coupon {
  code: string;
  /** The minimum subtotal that makes the code work, in minor units. */
  thresholdMinor: number;
  kind: CouponKind;
  /** For 'flat', the amount off in minor units. */
  flatMinor?: number;
  /** For 'percent', whole percent. */
  percent?: number;
  /** Ceiling on the discount in minor units. 0 or absent means uncapped. */
  capMinor?: number;
}

/**
 * What the code takes off a given subtotal. Returns 0 below the threshold
 * rather than throwing, because "not yet eligible" is a state the panel has to
 * render, not an error.
 */
export function discountOn(coupon: Coupon, subtotalMinor: number): number {
  if (subtotalMinor < coupon.thresholdMinor) return 0;
  const raw =
    coupon.kind === 'flat'
      ? (coupon.flatMinor ?? 0)
      : Math.floor((subtotalMinor * (coupon.percent ?? 0)) / 100);
  const cap = coupon.capMinor ?? 0;
  const capped = cap > 0 ? Math.min(raw, cap) : raw;
  return Math.min(capped, subtotalMinor);
}

/** What you hand over for a given subtotal with this code applied. */
export function payableOn(coupon: Coupon, subtotalMinor: number): number {
  return subtotalMinor - discountOn(coupon, subtotalMinor);
}

export function describe(coupon: Coupon): string {
  const head =
    coupon.kind === 'flat'
      ? `${formatMinor(coupon.flatMinor ?? 0)} off`
      : coupon.capMinor && coupon.capMinor > 0
        ? `${coupon.percent}% off up to ${formatMinor(coupon.capMinor)}`
        : `${coupon.percent}% off`;
  return `${head} above ${formatMinor(coupon.thresholdMinor)}`;
}
