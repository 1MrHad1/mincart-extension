import { describe, discountOn, payableOn, type Coupon } from '../core/coupon.js';
import { formatMinor, parseTyped } from '../core/money.js';
import { solveFills, type FillPlan } from '../core/solver.js';
import {
  addToCart,
  byPrice,
  fetchCart,
  fetchCatalogue,
  looksLikeShopify,
  type Cart,
  type Variant,
} from '../store/shopify.js';
import { detectOffers, type Suggestion } from './detect.js';
import { PANEL_CSS } from './styles.js';

const HOST_ID = 'mincart-root';

interface State {
  cart: Cart | null;
  catalogue: Variant[];
  suggestions: Suggestion[];
  coupon: Coupon | null;
  plans: FillPlan[];
  /** Which plan is open, and which variant fills each of its slots. */
  chosenPlan: number;
  picks: number[];
  status: 'loading' | 'ready' | 'adding' | 'added';
  error: string | null;
}

const state: State = {
  cart: null,
  catalogue: [],
  suggestions: [],
  coupon: null,
  plans: [],
  chosenPlan: 0,
  picks: [],
  status: 'loading',
  error: null,
};

let root: ShadowRoot | null = null;

export async function mountPanel(): Promise<void> {
  const existing = document.getElementById(HOST_ID);
  if (existing) {
    existing.remove();
    return;
  }

  const host = document.createElement('div');
  host.id = HOST_ID;
  root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = PANEL_CSS;
  root.append(style, document.createElement('div'));
  document.documentElement.append(host);

  render();

  if (!looksLikeShopify()) {
    state.status = 'ready';
    state.error =
      'This does not look like a Shopify store, so there is no cart or ' +
      'catalogue to read. It works on any Shopify storefront.';
    render();
    return;
  }

  try {
    const [cart, catalogue] = await Promise.all([fetchCart(), fetchCatalogue()]);
    state.cart = cart;
    state.catalogue = catalogue;
    state.suggestions = detectOffers();
    state.coupon = state.suggestions[0]?.coupon ?? null;
    state.status = 'ready';
    resolve();
  } catch (error) {
    state.status = 'ready';
    state.error = error instanceof Error ? error.message : String(error);
  }
  render();
}

/** Runs the solver against whatever the coupon and cart currently are. */
function resolve(): void {
  const { cart, coupon, catalogue } = state;
  state.plans = [];
  state.chosenPlan = 0;
  state.picks = [];
  if (!cart || !coupon) return;

  const gap = coupon.thresholdMinor - cart.subtotalMinor;
  if (gap <= 0) return;

  state.plans = solveFills({
    gapMinor: gap,
    pricesMinor: catalogue.map((v) => v.priceMinor),
    alternatives: 4,
  });
  choosePlan(0);
}

/** Opens a plan and fills each of its slots with a default product. */
function choosePlan(index: number): void {
  state.chosenPlan = index;
  const plan = state.plans[index];
  state.picks = [];
  if (!plan) return;

  const prices = byPrice(state.catalogue);
  for (const slot of plan.slots) {
    const options = prices.get(slot.priceMinor) ?? [];
    for (let n = 0; n < slot.qty; n++) {
      state.picks.push(options[n % Math.max(options.length, 1)]?.variantId ?? 0);
    }
  }
}

/** The slots of the open plan, flattened to one entry per item to buy. */
function openSlots(): { priceMinor: number; options: Variant[] }[] {
  const plan = state.plans[state.chosenPlan];
  if (!plan) return [];
  const prices = byPrice(state.catalogue);
  const flat: { priceMinor: number; options: Variant[] }[] = [];
  for (const slot of plan.slots) {
    const options = (prices.get(slot.priceMinor) ?? []).slice(0, 60);
    for (let n = 0; n < slot.qty; n++) {
      flat.push({ priceMinor: slot.priceMinor, options });
    }
  }
  return flat;
}

function render(): void {
  if (!root) return;
  const mount = root.lastElementChild as HTMLElement;
  mount.innerHTML = '';
  mount.append(panel());
}

function panel(): HTMLElement {
  const el = h('div', 'panel');
  el.append(header());

  const body = h('div', 'body');
  el.append(body);

  if (state.status === 'loading') {
    body.append(loading());
    return el;
  }
  if (state.error) {
    body.append(banner('err', state.error));
    return el;
  }

  body.append(cartSummary());
  body.append(couponSection());

  if (!state.coupon) {
    body.append(note('Set the offer above and it will work out the cheapest way to reach it.'));
    return el;
  }

  const cart = state.cart!;
  const gap = state.coupon.thresholdMinor - cart.subtotalMinor;

  if (gap <= 0) {
    body.append(
      banner(
        'ok',
        `Your cart already clears ${formatMinor(state.coupon.thresholdMinor)}. ` +
          `Adding anything else only costs you more.`,
      ),
    );
    return el;
  }

  body.append(
    note(
      `${formatMinor(gap)} short. Cheapest ways to clear it, nearest first.`,
    ),
  );
  body.append(plansSection());
  return el;
}

function header(): HTMLElement {
  const head = h('div', 'head');
  const brand = h('div', 'brand');
  brand.textContent = 'MinCart';
  const close = h('button', 'icon-btn') as HTMLButtonElement;
  close.textContent = '×';
  close.title = 'Close';
  close.setAttribute('aria-label', 'Close MinCart');
  close.onclick = () => document.getElementById(HOST_ID)?.remove();
  head.append(brand, h('div', 'spacer'), close);
  return head;
}

function loading(): HTMLElement {
  const row = h('div', 'row');
  row.style.padding = '18px 0';
  row.append(h('span', 'spin'), text('span', 'sub', 'Reading the cart and the catalogue'));
  return row;
}

function cartSummary(): HTMLElement {
  const cart = state.cart!;
  const wrap = h('div');
  wrap.append(labelFor('Your cart'));

  const card = h('div', 'card');
  const row = h('div', 'row between');
  row.append(
    text(
      'div',
      'sub',
      cart.itemCount === 0
        ? 'Empty'
        : `${cart.itemCount} ${cart.itemCount === 1 ? 'item' : 'items'} · ${state.catalogue.length} products in store`,
    ),
    text('div', 'money', formatMinor(cart.subtotalMinor)),
  );
  card.append(row);
  wrap.append(card);
  return wrap;
}

function couponSection(): HTMLElement {
  const wrap = h('div');
  wrap.append(labelFor('The offer'));

  if (state.suggestions.length > 0) {
    const chips = h('div', 'wrap');
    chips.style.marginBottom = '10px';
    for (const suggestion of state.suggestions.slice(0, 4)) {
      const chip = h('button', 'chip') as HTMLButtonElement;
      chip.textContent = describe(suggestion.coupon);
      chip.title = `Found on this page: "${suggestion.evidence}"`;
      chip.onclick = () => {
        state.coupon = { ...suggestion.coupon };
        resolve();
        render();
      };
      chips.append(chip);
    }
    wrap.append(chips);
  }

  const coupon: Coupon = state.coupon ?? {
    code: '',
    thresholdMinor: 0,
    kind: 'percent',
    percent: 20,
  };

  const card = h('div', 'card');
  const grid = h('div', 'row');
  grid.style.alignItems = 'flex-end';

  grid.append(
    field('Spend at least', formatPlain(coupon.thresholdMinor), (value) => {
      const minor = parseTyped(value);
      state.coupon = { ...coupon, thresholdMinor: minor ?? 0 };
      resolve();
      render();
    }),
    select(
      'Type',
      coupon.kind,
      [
        ['percent', '% off'],
        ['flat', 'Flat off'],
      ],
      (value) => {
        state.coupon = { ...coupon, kind: value as Coupon['kind'] };
        resolve();
        render();
      },
    ),
    field(
      coupon.kind === 'percent' ? 'Percent' : 'Amount',
      coupon.kind === 'percent'
        ? String(coupon.percent ?? 0)
        : formatPlain(coupon.flatMinor ?? 0),
      (value) => {
        state.coupon =
          coupon.kind === 'percent'
            ? { ...coupon, percent: Number(value) || 0 }
            : { ...coupon, flatMinor: parseTyped(value) ?? 0 };
        resolve();
        render();
      },
    ),
  );
  card.append(grid);
  wrap.append(card);
  return wrap;
}

function plansSection(): HTMLElement {
  const wrap = h('div');

  if (state.plans.length === 0) {
    wrap.append(
      banner(
        'warn',
        'Nothing in this catalogue reaches that minimum within a sensible ' +
          'number of items. Check the amount, or the offer may need more than ' +
          'this store sells.',
      ),
    );
    return wrap;
  }

  state.plans.forEach((plan, index) => {
    wrap.append(planCard(plan, index));
  });

  wrap.append(h('hr', 'rule'));
  wrap.append(picker());
  wrap.append(addButton());
  return wrap;
}

function planCard(plan: FillPlan, index: number): HTMLElement {
  const cart = state.cart!;
  const coupon = state.coupon!;
  const open = index === state.chosenPlan;

  const then = cart.subtotalMinor + plan.totalMinor;
  const payThen = payableOn(coupon, then);
  const delta = cart.subtotalMinor - payThen;

  const card = h('div', `card tappable${open ? ' picked' : ''}`);
  card.onclick = () => {
    choosePlan(index);
    render();
  };

  const top = h('div', 'row between');
  top.append(
    text(
      'div',
      'col',
      '',
    ),
  );
  top.firstElementChild!.append(
    text('div', 'money', `Add ${formatMinor(plan.totalMinor)}`),
    text(
      'div',
      'sub',
      `${plan.count} ${plan.count === 1 ? 'item' : 'items'} · ` +
        (plan.overshootMinor === 0
          ? 'lands exactly on it'
          : `${formatMinor(plan.overshootMinor)} over`),
    ),
  );
  top.append(text('div', 'big', formatMinor(payThen)));
  card.append(top);

  // The line that matters: more things, and still less money.
  const verdict = h('div', 'sub');
  verdict.style.marginTop = '8px';
  if (delta > 0) {
    verdict.className = 'sub good';
    verdict.textContent =
      `You get ${plan.count} more ${plan.count === 1 ? 'item' : 'items'} ` +
      `and pay ${formatMinor(delta)} less than the ${formatMinor(cart.subtotalMinor)} you would pay now.`;
  } else {
    verdict.className = 'sub bad';
    verdict.textContent =
      `Costs ${formatMinor(-delta)} more than just paying ` +
      `${formatMinor(cart.subtotalMinor)} for what you have.`;
  }
  card.append(verdict);

  if (open) {
    const detail = h('div', 'ghost');
    detail.style.marginTop = '8px';
    detail.textContent =
      `${formatMinor(then)} subtotal, less ${formatMinor(discountOn(coupon, then))} from ${coupon.code || 'the code'}.`;
    card.append(detail);
  }
  return card;
}

function picker(): HTMLElement {
  const wrap = h('div');
  wrap.append(labelFor('Which ones'));

  const slots = openSlots();
  slots.forEach((slot, index) => {
    const row = h('div', 'pick');
    const chosen = state.catalogue.find((v) => v.variantId === state.picks[index]);

    const img = document.createElement('img');
    img.className = 'thumb';
    img.alt = '';
    if (chosen?.image) img.src = chosen.image;
    row.append(img);

    const box = h('div', 'grow');
    const menu = document.createElement('select');
    for (const option of slot.options) {
      const item = document.createElement('option');
      item.value = String(option.variantId);
      item.textContent = option.variantTitle
        ? `${option.title} (${option.variantTitle})`
        : option.title;
      if (option.variantId === state.picks[index]) item.selected = true;
      menu.append(item);
    }
    menu.onchange = () => {
      state.picks[index] = Number(menu.value);
      render();
    };
    menu.onclick = (event) => event.stopPropagation();
    box.append(menu);
    box.append(
      text(
        'div',
        'ghost',
        `${formatMinor(slot.priceMinor)} · ${slot.options.length} to choose from`,
      ),
    );
    row.append(box);
    wrap.append(row);
  });

  return wrap;
}

function addButton(): HTMLElement {
  const wrap = h('div');
  wrap.style.marginTop = '12px';

  if (state.status === 'added') {
    wrap.append(
      banner(
        'ok',
        `Added. Your cart is now ${formatMinor(state.cart!.subtotalMinor)}. ` +
          `Apply ${state.coupon?.code || 'the code'} at checkout.`,
      ),
    );
    return wrap;
  }

  const button = h('button', 'btn') as HTMLButtonElement;
  const busy = state.status === 'adding';
  button.disabled = busy || state.picks.length === 0;
  button.textContent = busy ? 'Adding' : 'Add these to the cart';
  button.onclick = async () => {
    state.status = 'adding';
    state.error = null;
    render();
    try {
      const counts = new Map<number, number>();
      for (const id of state.picks) counts.set(id, (counts.get(id) ?? 0) + 1);
      state.cart = await addToCart(
        [...counts].map(([variantId, quantity]) => ({ variantId, quantity })),
      );
      state.status = 'added';
    } catch (error) {
      state.status = 'ready';
      state.error = error instanceof Error ? error.message : String(error);
    }
    render();
  };
  wrap.append(button);
  return wrap;
}

// --- small helpers ---------------------------------------------------------

function h(tag: string, className = ''): HTMLElement {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}

function text(tag: string, className: string, content: string): HTMLElement {
  const el = h(tag, className);
  el.textContent = content;
  return el;
}

function labelFor(content: string): HTMLElement {
  return text('div', 'label', content);
}

function note(content: string): HTMLElement {
  const el = text('div', 'sub', content);
  el.style.margin = '14px 0 10px';
  return el;
}

function banner(tone: 'ok' | 'warn' | 'err', content: string): HTMLElement {
  const el = text('div', `banner ${tone}`, content);
  el.style.marginTop = '14px';
  return el;
}

function field(
  label: string,
  value: string,
  onCommit: (value: string) => void,
): HTMLElement {
  const wrap = h('label', 'field grow');
  wrap.append(text('span', '', label));
  const input = document.createElement('input');
  input.value = value;
  input.inputMode = 'decimal';
  input.onchange = () => onCommit(input.value);
  input.onclick = (event) => event.stopPropagation();
  wrap.append(input);
  return wrap;
}

function select(
  label: string,
  value: string,
  options: [string, string][],
  onChange: (value: string) => void,
): HTMLElement {
  const wrap = h('label', 'field');
  wrap.style.width = '104px';
  wrap.append(text('span', '', label));
  const menu = document.createElement('select');
  for (const [key, title] of options) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = title;
    if (key === value) option.selected = true;
    menu.append(option);
  }
  menu.onchange = () => onChange(menu.value);
  wrap.append(menu);
  return wrap;
}

function formatPlain(minor: number): string {
  if (!minor) return '';
  return String(Math.round(minor / 100));
}
