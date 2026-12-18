import { describe, expect, it } from "vitest";
import {
  priceBox,
  stockNeeds,
  stockShortfall,
  type BoxDef,
  type BoxItemDef,
} from "../../supabase/functions/_shared/box-pricing";

const box: BoxDef = { id: "box", name: "Chill Box", price: 350, pick_count: 3, categories: ["Drinks", "Snacks"], stock: 2, active: true };
const item = (id: string, over: Partial<BoxItemDef> = {}): BoxItemDef => ({
  id, name: id, category: "Drinks", price: 0, is_addon: false, stock: 5, active: true, ...over,
});
const items = [
  item("tea"),
  item("biltong", { category: "Snacks", price: 20 }),
  item("oil", { category: "CBD Oil" }),
  item("grinder", { category: "Add-ons", is_addon: true, price: 105 }),
  item("gone", { active: false }),
];

describe("box pricing", () => {
  it("charges the box price plus premium picks and add-ons", () => {
    const r = priceBox(box, items, { picks: { tea: 2, biltong: 1 }, addons: { grinder: 1 } });
    expect(r.error).toBeNull();
    expect(r.unitPrice).toBe(350 + 20 + 105);
  });

  it("refuses a box that is not filled exactly", () => {
    expect(priceBox(box, items, { picks: { tea: 2 }, addons: {} }).error).toMatch(/exactly 3/);
    expect(priceBox(box, items, { picks: { tea: 4 }, addons: {} }).error).toMatch(/exactly 3/);
  });

  it("refuses picks the box does not allow", () => {
    expect(priceBox(box, items, { picks: { tea: 2, oil: 1 }, addons: {} }).error).not.toBeNull();
    expect(priceBox(box, items, { picks: { tea: 2, grinder: 1 }, addons: {} }).error).not.toBeNull();
    expect(priceBox(box, items, { picks: { tea: 2, gone: 1 }, addons: {} }).error).not.toBeNull();
    expect(priceBox(box, items, { picks: { tea: 2, nope: 1 }, addons: {} }).error).not.toBeNull();
  });

  it("refuses a pick used as an add-on, and bad quantities", () => {
    expect(priceBox(box, items, { picks: { tea: 3 }, addons: { tea: 1 } }).error).not.toBeNull();
    expect(priceBox(box, items, { picks: { tea: 3 }, addons: { grinder: 11 } }).error).not.toBeNull();
    expect(priceBox(box, items, { picks: { tea: 3.5 } as never, addons: {} }).error).not.toBeNull();
    expect(priceBox(box, items, { picks: { tea: 4, biltong: -1 }, addons: {} }).error).not.toBeNull();
  });

  it("refuses a box that is switched off", () => {
    expect(priceBox({ ...box, active: false }, items, { picks: { tea: 3 }, addons: {} }).error).not.toBeNull();
  });
});

describe("box stock", () => {
  const selection = { picks: { tea: 2, biltong: 1 }, addons: { grinder: 1 } };

  it("multiplies picks and add-ons by the number of boxes", () => {
    const needs = stockNeeds([{ box, selection, quantity: 2 }]);
    expect(needs.boxes).toEqual([{ id: "box", qty: 2 }]);
    expect(needs.items).toContainEqual({ id: "tea", qty: 4 });
    expect(needs.items).toContainEqual({ id: "grinder", qty: 2 });
  });

  it("passes when everything is in stock", () => {
    expect(stockShortfall([{ box, selection, quantity: 2 }], items)).toBeNull();
  });

  it("names the box when there are not enough boxes", () => {
    expect(stockShortfall([{ box, selection, quantity: 3 }], items)).toBe("Chill Box");
  });

  it("names the item that runs out across several boxes", () => {
    const lines = [
      { box, selection: { picks: { tea: 3 }, addons: {} }, quantity: 1 },
      { box, selection: { picks: { tea: 3 }, addons: {} }, quantity: 1 },
    ];
    expect(stockShortfall(lines, items)).toBe("tea");
  });
});
