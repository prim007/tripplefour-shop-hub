import type { Product } from "@/data/products";
import {
  priceBox,
  type BoxDef,
  type BoxItemDef,
  type BoxSelection,
} from "../../supabase/functions/_shared/box-pricing";

export * from "../../supabase/functions/_shared/box-pricing";

export interface VarietyBox extends BoxDef {
  slug: string;
  tagline: string;
  description: string;
  image_url: string | null;
  sort_order: number;
}

export interface BoxItem extends BoxItemDef {
  description: string;
  image_url?: string | null;
  sort_order: number;
}

const signature = (map: Record<string, number>) =>
  Object.entries(map)
    .filter(([, qty]) => qty > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, qty]) => `${id.slice(0, 8)}x${qty}`)
    .join(".");

/** Turns a built box into a cart line. Two boxes built the same way share one line. */
export function boxCartProduct(
  box: VarietyBox,
  items: BoxItem[],
  selection: BoxSelection,
  fallbackImage: string,
): Product | null {
  const priced = priceBox(box, items, selection);
  if (priced.error) return null;
  return {
    id: `box:${box.id}:${signature(selection.picks)}:${signature(selection.addons)}`,
    name: box.name,
    category: "Box Variety",
    price: priced.unitPrice,
    description: box.tagline,
    image: box.image_url || fallbackImage,
    box: {
      boxId: box.id,
      picks: { ...selection.picks },
      addons: { ...selection.addons },
      lines: [
        ...priced.picks.map((l) => `${l.quantity}× ${l.name}`),
        ...priced.addons.map((l) => `+ ${l.quantity}× ${l.name}`),
      ],
    },
  };
}
