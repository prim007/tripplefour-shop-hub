// Box Variety pricing and stock rules. Pure TypeScript with no runtime imports,
// so the order function and the website both use this one copy.

export interface BoxDef {
  id: string;
  name: string;
  price: number;
  pick_count: number;
  categories: string[];
  stock: number;
  active: boolean;
}

export interface BoxItemDef {
  id: string;
  name: string;
  category: string;
  price: number;
  is_addon: boolean;
  stock: number;
  active: boolean;
}

export interface BoxSelection {
  picks: Record<string, number>;
  addons: Record<string, number>;
}

export interface PricedLine {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

export interface BoxPriceResult {
  error: string | null;
  unitPrice: number;
  picks: PricedLine[];
  addons: PricedLine[];
}

export const MAX_ADDON_QTY = 10;

function entries(map: Record<string, number> | undefined | null): [string, number][] | null {
  if (map == null) return [];
  if (typeof map !== "object" || Array.isArray(map)) return null;
  const out: [string, number][] = [];
  for (const [id, raw] of Object.entries(map)) {
    const qty = Number(raw);
    if (!Number.isInteger(qty) || qty < 0) return null;
    if (qty > 0) out.push([id, qty]);
  }
  return out;
}

function fail(error: string): BoxPriceResult {
  return { error, unitPrice: 0, picks: [], addons: [] };
}

/** Whether a box lets the shopper pick this item. */
export function isPickAllowed(box: BoxDef, item: BoxItemDef): boolean {
  if (item.is_addon || !item.active) return false;
  return box.categories.length === 0 || box.categories.includes(item.category);
}

/**
 * Price of one box as the shopper built it: the box price, plus the extra cost
 * of any premium picks, plus the add-ons. The picks must fill the box exactly.
 */
export function priceBox(box: BoxDef, items: BoxItemDef[], selection: BoxSelection): BoxPriceResult {
  if (!box || !box.active) return fail("This box is no longer available.");

  const pickEntries = entries(selection?.picks);
  const addonEntries = entries(selection?.addons);
  if (!pickEntries || !addonEntries) return fail("That box selection is not valid.");

  const byId = new Map(items.map((i) => [i.id, i]));
  const picks: PricedLine[] = [];
  const addons: PricedLine[] = [];
  let picked = 0;
  let unitPrice = Number(box.price);

  for (const [id, quantity] of pickEntries) {
    const item = byId.get(id);
    if (!item || !isPickAllowed(box, item)) {
      return fail(`${item?.name ?? "One of your picks"} is not available for ${box.name}.`);
    }
    picked += quantity;
    unitPrice += Number(item.price) * quantity;
    picks.push({ id, name: item.name, quantity, price: Number(item.price) });
  }

  if (picked !== box.pick_count) {
    return fail(`${box.name} needs exactly ${box.pick_count} picks — you chose ${picked}.`);
  }

  for (const [id, quantity] of addonEntries) {
    const item = byId.get(id);
    if (!item || !item.is_addon || !item.active) {
      return fail(`${item?.name ?? "One of your add-ons"} is no longer available.`);
    }
    if (quantity > MAX_ADDON_QTY) {
      return fail(`You can add at most ${MAX_ADDON_QTY} of ${item.name} per box.`);
    }
    unitPrice += Number(item.price) * quantity;
    addons.push({ id, name: item.name, quantity, price: Number(item.price) });
  }

  return { error: null, unitPrice, picks, addons };
}

export interface BoxOrderLine {
  box: BoxDef;
  selection: BoxSelection;
  quantity: number;
}

export interface StockNeeds {
  boxes: { id: string; qty: number }[];
  items: { id: string; qty: number }[];
}

/** Total stock an order takes: each box, and every pick and add-on times the number of boxes. */
export function stockNeeds(lines: BoxOrderLine[]): StockNeeds {
  const boxes = new Map<string, number>();
  const items = new Map<string, number>();
  for (const line of lines) {
    boxes.set(line.box.id, (boxes.get(line.box.id) ?? 0) + line.quantity);
    for (const map of [line.selection.picks, line.selection.addons]) {
      for (const [id, qty] of entries(map) ?? []) {
        items.set(id, (items.get(id) ?? 0) + qty * line.quantity);
      }
    }
  }
  return {
    boxes: [...boxes].map(([id, qty]) => ({ id, qty })),
    items: [...items].map(([id, qty]) => ({ id, qty })),
  };
}

/** Name of the first box or item the order needs more of than is in stock, or null when all is in stock. */
export function stockShortfall(lines: BoxOrderLine[], items: BoxItemDef[]): string | null {
  const needs = stockNeeds(lines);
  for (const need of needs.boxes) {
    const box = lines.find((l) => l.box.id === need.id)?.box;
    if (!box || Number(box.stock) < need.qty) return box?.name ?? "This box";
  }
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const need of needs.items) {
    const item = byId.get(need.id);
    if (!item || Number(item.stock) < need.qty) return item?.name ?? "An item";
  }
  return null;
}

/** One-line description of a built box, used on orders, emails and invoices. */
export function describeBox(result: BoxPriceResult): string {
  const part = (l: PricedLine) => `${l.quantity}× ${l.name}`;
  const picks = result.picks.map(part).join(", ");
  const addons = result.addons.map(part).join(", ");
  return addons ? `${picks} + add-ons: ${addons}` : picks;
}
