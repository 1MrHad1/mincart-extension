import { asMinor, parseDecimalMinor } from '../core/money.js';

/**
 * Talks to a Shopify storefront.
 *
 * Every endpoint here is one the store already serves to its own theme, on
 * the same origin, with the shopper's own session. Nothing is scraped out of
 * the DOM, which is the whole reason this is reliable: a theme redesign
 * breaks a scraper and does not touch /cart.js.
 *
 * The one trap is units. /cart.js returns integer minor units (189900) and
 * /products.json returns a decimal string ("1899.00"). Reading either as the
 * other is a factor of a hundred wrong, and a factor of a hundred wrong in a
 * threshold calculation looks like a working app giving confident nonsense.
 */

export interface CartLine {
  variantId: number;
  productTitle: string;
  variantTitle: string | null;
  quantity: number;
  unitMinor: number;
  lineMinor: number;
  url: string;
  image: string | null;
}

export interface Cart {
  lines: CartLine[];
  /** Subtotal after line discounts, which is what a minimum is measured on. */
  subtotalMinor: number;
  currency: string;
  itemCount: number;
}

export interface Variant {
  variantId: number;
  productId: number;
  title: string;
  variantTitle: string | null;
  priceMinor: number;
  handle: string;
  image: string | null;
  productType: string;
  available: boolean;
}

/** Only a Shopify storefront serves this object into the page. */
export function looksLikeShopify(): boolean {
  const w = window as unknown as { Shopify?: unknown };
  if (w.Shopify) return true;
  return document.querySelector('script[src*="cdn.shopify.com"]') !== null;
}

export async function fetchCart(): Promise<Cart> {
  const res = await fetch('/cart.js', {
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error(`cart.js returned ${res.status}`);
  const data = (await res.json()) as ShopifyCart;

  return {
    lines: (data.items ?? []).map((item) => ({
      variantId: item.id,
      productTitle: item.product_title,
      variantTitle: item.variant_title ?? null,
      quantity: item.quantity,
      unitMinor: asMinor(item.price),
      lineMinor: asMinor(item.line_price),
      url: item.url,
      image: item.image ?? null,
    })),
    // items_subtotal_price is after line discounts and before cart ones,
    // which is the number a minimum order value is actually measured against.
    subtotalMinor: asMinor(data.items_subtotal_price ?? data.total_price ?? 0),
    currency: data.currency ?? 'INR',
    itemCount: data.item_count ?? 0,
  };
}

/**
 * The published catalogue. Paged, because a store of any size will not fit in
 * one response, and capped, because nobody needs ten thousand variants to
 * find two shirts and the shopper is waiting.
 */
export async function fetchCatalogue(
  // Twelve pages is 3,000 products. Snitch has roughly 7,900 available
  // variants across fewer products than that, and stopping short is not a
  // slow answer, it is a wrong one: miss the cheapest price band and the
  // solver confidently recommends something dearer.
  maxPages = 12,
  onProgress?: (loaded: number) => void,
): Promise<Variant[]> {
  const variants: Variant[] = [];

  for (let page = 1; page <= maxPages; page++) {
    const res = await fetch(`/products.json?limit=250&page=${page}`, {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });
    if (!res.ok) break;
    const data = (await res.json()) as { products?: ShopifyProduct[] };
    const products = data.products ?? [];
    if (products.length === 0) break;

    for (const product of products) {
      const cover = product.images?.[0]?.src ?? null;
      for (const variant of product.variants ?? []) {
        const priceMinor = parseDecimalMinor(variant.price);
        if (!Number.isFinite(priceMinor) || priceMinor <= 0) continue;
        variants.push({
          variantId: variant.id,
          productId: product.id,
          title: product.title,
          variantTitle: variant.title === 'Default Title' ? null : variant.title,
          priceMinor,
          handle: product.handle,
          image: variant.featured_image?.src ?? cover,
          productType: product.product_type ?? '',
          available: variant.available !== false,
        });
      }
    }
    onProgress?.(variants.length);
    if (products.length < 250) break;
  }

  return variants.filter((v) => v.available);
}

/**
 * Puts the chosen things in the real cart.
 *
 * One request with every line rather than one per line: Shopify applies them
 * atomically, so a failure halfway cannot leave the shopper with half of a
 * plan that no longer clears the threshold.
 */
export async function addToCart(
  items: { variantId: number; quantity: number }[],
): Promise<Cart> {
  const res = await fetch('/cart/add.js', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'same-origin',
    body: JSON.stringify({
      items: items.map((i) => ({ id: i.variantId, quantity: i.quantity })),
    }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as
      | { description?: string; message?: string }
      | null;
    throw new Error(
      body?.description ?? body?.message ?? `add to cart failed (${res.status})`,
    );
  }
  return fetchCart();
}

/** Groups a catalogue by price, which is the unit the solver thinks in. */
export function byPrice(variants: Variant[]): Map<number, Variant[]> {
  const map = new Map<number, Variant[]>();
  for (const variant of variants) {
    const list = map.get(variant.priceMinor);
    if (list) list.push(variant);
    else map.set(variant.priceMinor, [variant]);
  }
  return map;
}

// --- what Shopify actually sends -------------------------------------------

interface ShopifyCart {
  items?: {
    id: number;
    product_title: string;
    variant_title?: string | null;
    quantity: number;
    price: number;
    line_price: number;
    url: string;
    image?: string | null;
  }[];
  items_subtotal_price?: number;
  total_price?: number;
  item_count?: number;
  currency?: string;
}

interface ShopifyProduct {
  id: number;
  title: string;
  handle: string;
  product_type?: string;
  images?: { src: string }[];
  variants?: {
    id: number;
    title: string;
    price: string;
    available?: boolean;
    featured_image?: { src: string } | null;
  }[];
}
