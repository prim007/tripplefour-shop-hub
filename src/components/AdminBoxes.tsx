import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Plus, RefreshCw, Save, Trash2 } from "lucide-react";

interface BoxRow {
  key: string;
  id?: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  price: number | string;
  pick_count: number | string;
  categories: string;
  image_url: string;
  stock: number | string;
  active: boolean;
  sort_order: number | string;
}

interface ItemRow {
  key: string;
  id?: string;
  name: string;
  category: string;
  description: string;
  image_url: string;
  price: number | string;
  is_addon: boolean;
  stock: number | string;
  active: boolean;
  sort_order: number | string;
}

const baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-orders`;
let draftCount = 0;
const draftKey = () => `new-${++draftCount}`;

export default function AdminBoxes({ adminKey }: { adminKey: string }) {
  const [boxes, setBoxes] = useState<BoxRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const headers = { "x-admin-key": adminKey, "Content-Type": "application/json" };

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch(`${baseUrl}?action=list-boxes`, { headers });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setBoxes(
        (data.boxes ?? []).map((b: any) => ({
          ...b,
          key: b.id,
          categories: (b.categories ?? []).join(", "),
          image_url: b.image_url ?? "",
        })),
      );
      setItems((data.items ?? []).map((i: any) => ({ ...i, key: i.id, image_url: i.image_url ?? "" })));
    } catch {
      setFailed(true);
    }
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const post = async (action: string, body: unknown) => {
    const res = await fetch(`${baseUrl}?action=${action}`, { method: "POST", headers, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const fields = data?.fields ? ` (${Object.keys(data.fields).join(", ")})` : "";
      throw new Error((data?.error || "Could not save.") + fields);
    }
    return data;
  };

  const editBox = (key: string, patch: Partial<BoxRow>) =>
    setBoxes((prev) => prev.map((b) => (b.key === key ? { ...b, ...patch } : b)));
  const editItem = (key: string, patch: Partial<ItemRow>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  const saveBox = async (box: BoxRow) => {
    setBusy(box.key);
    try {
      const { key, categories, ...rest } = box;
      const saved = await post("save-box", {
        ...rest,
        categories: categories.split(",").map((c) => c.trim()).filter(Boolean),
        image_url: box.image_url.trim() || null,
      });
      editBox(key, { id: saved.id });
      toast({ title: "Box saved", description: saved.name });
    } catch (e) {
      toast({ title: "Box not saved", description: (e as Error).message, variant: "destructive" });
    }
    setBusy(null);
  };

  const saveItem = async (item: ItemRow) => {
    setBusy(item.key);
    try {
      const { key, ...rest } = item;
      const saved = await post("save-box-item", { ...rest, image_url: item.image_url.trim() || null });
      editItem(key, { id: saved.id });
      toast({ title: "Item saved", description: saved.name });
    } catch (e) {
      toast({ title: "Item not saved", description: (e as Error).message, variant: "destructive" });
    }
    setBusy(null);
  };

  const remove = async (kind: "box" | "item", row: { key: string; id?: string; name: string }) => {
    if (row.id && !window.confirm(`Delete "${row.name}"? This cannot be undone. Past orders keep their details.`)) return;
    setBusy(row.key);
    try {
      if (row.id) await post(kind === "box" ? "delete-box" : "delete-box-item", { id: row.id });
      if (kind === "box") setBoxes((prev) => prev.filter((b) => b.key !== row.key));
      else setItems((prev) => prev.filter((i) => i.key !== row.key));
    } catch (e) {
      toast({ title: "Could not delete", description: (e as Error).message, variant: "destructive" });
    }
    setBusy(null);
  };

  const addBox = () =>
    setBoxes((prev) => [
      ...prev,
      { key: draftKey(), slug: "", name: "", tagline: "", description: "", price: 0, pick_count: 5, categories: "", image_url: "", stock: 0, active: false, sort_order: prev.length + 1 },
    ]);
  const addItem = (is_addon: boolean) =>
    setItems((prev) => [
      ...prev,
      { key: draftKey(), name: "", category: is_addon ? "Add-ons" : "", description: "", image_url: "", price: 0, is_addon, stock: 0, active: true, sort_order: prev.length + 1 },
    ]);

  if (failed) {
    return (
      <div className="rounded-xl border p-6 text-center" role="alert">
        <p className="font-semibold">Boxes could not be loaded.</p>
        <Button className="mt-3" variant="outline" onClick={load}>Try again</Button>
      </div>
    );
  }

  const field = "h-9 text-sm";

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Box orders appear in the Orders tab with their contents. Stock comes off when an order is placed.
        </p>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      <section aria-labelledby="admin-boxes-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="admin-boxes-heading" className="font-display text-xl font-bold">Boxes</h2>
          <Button size="sm" onClick={addBox}><Plus className="mr-1.5 h-3.5 w-3.5" /> New box</Button>
        </div>
        {boxes.length === 0 && !loading && <p className="text-sm text-muted-foreground">No boxes yet. Add your first one.</p>}
        <div className="space-y-4">
          {boxes.map((box) => (
            <div key={box.key} className="rounded-xl border bg-card p-4" data-testid="admin-box">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="lg:col-span-2">
                  <Label htmlFor={`bn-${box.key}`}>Box name</Label>
                  <Input id={`bn-${box.key}`} className={field} value={box.name} onChange={(e) => editBox(box.key, { name: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor={`bp-${box.key}`}>Price (R)</Label>
                  <Input id={`bp-${box.key}`} className={field} type="number" min={0} value={box.price} onChange={(e) => editBox(box.key, { price: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor={`bc-${box.key}`}>Picks included</Label>
                  <Input id={`bc-${box.key}`} className={field} type="number" min={1} max={30} value={box.pick_count} onChange={(e) => editBox(box.key, { pick_count: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor={`bs-${box.key}`}>Boxes in stock</Label>
                  <Input id={`bs-${box.key}`} className={field} type="number" min={0} value={box.stock} onChange={(e) => editBox(box.key, { stock: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor={`bo-${box.key}`}>Position</Label>
                  <Input id={`bo-${box.key}`} className={field} type="number" min={0} value={box.sort_order} onChange={(e) => editBox(box.key, { sort_order: e.target.value })} />
                </div>
                <div className="lg:col-span-2">
                  <Label htmlFor={`bl-${box.key}`}>Link name (e.g. chill-session)</Label>
                  <Input id={`bl-${box.key}`} className={field} value={box.slug} onChange={(e) => editBox(box.key, { slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} />
                </div>
                <div className="lg:col-span-4">
                  <Label htmlFor={`bt-${box.key}`}>Short line under the name</Label>
                  <Input id={`bt-${box.key}`} className={field} value={box.tagline} onChange={(e) => editBox(box.key, { tagline: e.target.value })} />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <Label htmlFor={`bg-${box.key}`}>Groups shoppers can pick from (comma separated, empty = all)</Label>
                  <Input id={`bg-${box.key}`} className={field} value={box.categories} placeholder="Drinks, Snacks, CBD Oil" onChange={(e) => editBox(box.key, { categories: e.target.value })} />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <Label htmlFor={`bi-${box.key}`}>Picture link</Label>
                  <Input id={`bi-${box.key}`} className={field} value={box.image_url} onChange={(e) => editBox(box.key, { image_url: e.target.value })} />
                </div>
                <div className="sm:col-span-2 lg:col-span-6">
                  <Label htmlFor={`bd-${box.key}`}>Description</Label>
                  <Textarea id={`bd-${box.key}`} rows={2} value={box.description} onChange={(e) => editBox(box.key, { description: e.target.value })} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={box.active} onChange={(e) => editBox(box.key, { active: e.target.checked })} />
                  On sale {!box.id && <span className="text-xs text-muted-foreground">(not saved yet)</span>}
                </label>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" className="text-destructive" disabled={busy === box.key} onClick={() => remove("box", box)}>
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
                  </Button>
                  <Button size="sm" disabled={busy === box.key} onClick={() => saveBox(box)}>
                    <Save className="mr-1.5 h-3.5 w-3.5" /> Save box
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {([false, true] as const).map((addonSection) => {
        const rows = items.filter((i) => i.is_addon === addonSection);
        const title = addonSection ? "Add-ons" : "Box contents";
        return (
          <section key={title} aria-label={title}>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">{title}</h2>
              <Button size="sm" onClick={() => addItem(addonSection)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> {addonSection ? "New add-on" : "New item"}
              </Button>
            </div>
            <p className="mb-3 text-sm text-muted-foreground">
              {addonSection
                ? "Paid extras shoppers can add to any box. The price is charged for each one."
                : "Things shoppers can pick to fill a box. Extra cost is added on top of the box price; leave it at 0 for included items."}
            </p>
            {rows.length === 0 && !loading && <p className="text-sm text-muted-foreground">Nothing here yet.</p>}
            <div className="space-y-2">
              {rows.map((item) => (
                <div key={item.key} className="grid items-end gap-2 rounded-lg border bg-card p-3 sm:grid-cols-12" data-testid="admin-box-item">
                  <div className="sm:col-span-4">
                    <Label htmlFor={`in-${item.key}`} className="text-xs">Name</Label>
                    <Input id={`in-${item.key}`} className={field} value={item.name} onChange={(e) => editItem(item.key, { name: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor={`ic-${item.key}`} className="text-xs">Group</Label>
                    <Input id={`ic-${item.key}`} className={field} value={item.category} onChange={(e) => editItem(item.key, { category: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor={`ip-${item.key}`} className="text-xs">{addonSection ? "Price (R)" : "Extra cost (R)"}</Label>
                    <Input id={`ip-${item.key}`} className={field} type="number" min={0} value={item.price} onChange={(e) => editItem(item.key, { price: e.target.value })} />
                  </div>
                  <div className="sm:col-span-1">
                    <Label htmlFor={`is-${item.key}`} className="text-xs">Stock</Label>
                    <Input id={`is-${item.key}`} className={field} type="number" min={0} value={item.stock} onChange={(e) => editItem(item.key, { stock: e.target.value })} />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-3">
                    <label className="flex items-center gap-1.5 text-xs">
                      <input type="checkbox" className="h-4 w-4 accent-[hsl(var(--primary))]" checked={item.active} onChange={(e) => editItem(item.key, { active: e.target.checked })} />
                      On sale
                    </label>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive" disabled={busy === item.key} onClick={() => remove("item", item)} aria-label={`Delete ${item.name || "item"}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <Button size="sm" className="h-9" disabled={busy === item.key} onClick={() => saveItem(item)}>
                        <Save className="mr-1.5 h-3.5 w-3.5" /> Save
                      </Button>
                    </div>
                  </div>
                  <div className="sm:col-span-12 flex items-center gap-3">
                    {item.image_url && <img src={item.image_url} alt={item.name} width={48} height={48} loading="lazy" className="h-12 w-12 rounded object-contain" />}
                    <div className="flex-1">
                      <Label htmlFor={`ii-${item.key}`} className="text-xs">Item picture link</Label>
                      <Input id={`ii-${item.key}`} className={field} value={item.image_url} onChange={(e) => editItem(item.key, { image_url: e.target.value })} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
