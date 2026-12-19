import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { BoxItem, VarietyBox } from "@/lib/boxes";

const num = (v: unknown) => Number(v ?? 0);

/** Boxes currently on sale, in the order set in the admin dashboard. */
export function useBoxes() {
  return useQuery({
    queryKey: ["variety-boxes"],
    queryFn: async (): Promise<VarietyBox[]> => {
      const { data, error } = await supabase
        .from("variety_boxes")
        .select("id, slug, name, tagline, description, price, pick_count, categories, image_url, stock, active, sort_order")
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((b) => ({ ...b, price: num(b.price), categories: b.categories ?? [] }));
    },
  });
}

/** Items and add-ons currently on sale for building a box. */
export function useBoxItems() {
  return useQuery({
    queryKey: ["box-items"],
    queryFn: async (): Promise<BoxItem[]> => {
      const { data, error } = await supabase
        .from("box_items")
        .select("id, name, category, description, image_url, price, is_addon, stock, active, sort_order")
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((i) => ({ ...i, price: num(i.price) }));
    },
  });
}
