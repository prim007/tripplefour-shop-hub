import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Check, Loader2, Minus, Plus, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useBoxes, useBoxItems } from "@/hooks/useBoxes";
import { useCart } from "@/context/CartContext";
import { useCartDrawer } from "@/context/CartDrawerContext";
import { Analytics } from "@/lib/analytics";
import { trackFunnel } from "@/lib/funnel";
import { MAX_ADDON_QTY, boxCartProduct, isPickAllowed, type BoxItem } from "@/lib/boxes";
import bannerAsset from "@/assets/boxes/box-banner.jpg.asset.json";

type QtyMap = Record<string, number>;

function Stepper({ item, qty, canAdd, onChange }: { item: BoxItem; qty: number; canAdd: boolean; onChange: (next: number) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9 rounded-none"
        disabled={qty === 0}
        onClick={() => onChange(qty - 1)}
        aria-label={`Remove one ${item.name}`}
      >
        <Minus className="h-3.5 w-3.5" />
      </Button>
      <span className="w-7 text-center text-sm font-semibold tabular-nums" aria-live="polite" aria-label={`${qty} of ${item.name} chosen`}>
        {qty}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-9 w-9 rounded-none"
        disabled={!canAdd}
        onClick={() => onChange(qty + 1)}
        aria-label={`Add one ${item.name}`}
      >
        <Plus className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

function ItemRow({ item, qty, canAdd, priceLabel, onChange }: { item: BoxItem; qty: number; canAdd: boolean; priceLabel: string; onChange: (next: number) => void }) {
  const soldOut = item.stock <= 0;
  return (
    <li className={`flex flex-wrap items-center justify-between gap-3 border-b border-border/60 py-3 ${soldOut ? "opacity-50" : ""}`}>
      {item.image_url && <img src={item.image_url} alt={item.name} width={80} height={80} loading="lazy" className="h-20 w-20 shrink-0 rounded-lg bg-background object-contain" />}
      <div className="min-w-0 flex-1 basis-32">
        <p className="text-sm font-semibold">{item.name}</p>
        {item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}
        <p className="mt-0.5 text-xs">
          <span className="font-semibold text-primary">{priceLabel}</span>
          {soldOut ? (
            <span className="ml-2 font-semibold uppercase tracking-wider text-destructive">Sold out</span>
          ) : item.stock <= 5 ? (
            <span className="ml-2 text-muted-foreground">Only {item.stock} left</span>
          ) : null}
        </p>
      </div>
      <Stepper item={item} qty={qty} canAdd={canAdd && !soldOut && qty < item.stock} onChange={onChange} />
    </li>
  );
}

export default function BoxDetail() {
  const { slug } = useParams();
  const boxesQuery = useBoxes();
  const itemsQuery = useBoxItems();
  const { addItem } = useCart();
  const { open } = useCartDrawer();
  const [picks, setPicks] = useState<QtyMap>({});
  const [addons, setAddons] = useState<QtyMap>({});

  const box = boxesQuery.data?.find((b) => b.slug === slug);
  const items = itemsQuery.data ?? [];

  const pickGroups = useMemo(() => {
    if (!box) return [];
    const allowed = items.filter((i) => isPickAllowed(box, i));
    const order = box.categories.length ? box.categories : [...new Set(allowed.map((i) => i.category))];
    return order
      .map((category) => ({ category, items: allowed.filter((i) => i.category === category) }))
      .filter((g) => g.items.length > 0);
  }, [box, items]);
  const addonItems = items.filter((i) => i.is_addon);

  const shell = (children: React.ReactNode) => (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 px-4 py-10 sm:px-6">{children}</main>
      <Footer />
    </div>
  );

  if (boxesQuery.isLoading || itemsQuery.isLoading) {
    return shell(
      <div className="flex min-h-[40vh] items-center justify-center" aria-busy="true">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Loading box" />
      </div>,
    );
  }

  if (boxesQuery.isError || itemsQuery.isError) {
    return shell(
      <div className="mx-auto max-w-md py-16 text-center" role="alert">
        <h1 className="font-display text-2xl font-bold uppercase">We couldn't load this box</h1>
        <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
        <Button className="mt-5 rounded-none" onClick={() => { boxesQuery.refetch(); itemsQuery.refetch(); }}>Try again</Button>
      </div>,
    );
  }

  if (!box) {
    return shell(
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-2xl font-bold uppercase">Box not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">This box isn't on sale any more.</p>
        <Button asChild className="mt-5 rounded-none"><Link to="/boxes">See all boxes</Link></Button>
      </div>,
    );
  }

  const picked = Object.values(picks).reduce((a, b) => a + b, 0);
  const remaining = box.pick_count - picked;
  const byId = new Map(items.map((i) => [i.id, i]));
  const sum = (map: QtyMap) => Object.entries(map).reduce((t, [id, q]) => t + (byId.get(id)?.price ?? 0) * q, 0);
  const upgrades = sum(picks);
  const addonsTotal = sum(addons);
  const total = box.price + upgrades + addonsTotal;
  const boxSoldOut = box.stock <= 0;
  const ready = remaining === 0 && !boxSoldOut;

  const setQty = (setter: typeof setPicks) => (id: string, next: number) =>
    setter((prev) => {
      const copy = { ...prev };
      if (next <= 0) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  const setPick = setQty(setPicks);
  const setAddon = setQty(setAddons);

  const handleAdd = () => {
    const product = boxCartProduct(box, items, { picks, addons }, bannerAsset.url);
    if (!product) {
      toast({ title: "Finish your box first", description: `Choose ${box.pick_count} items to fill this box.`, variant: "destructive" });
      return;
    }
    addItem(product);
    trackFunnel("add_to_cart", `box:${box.slug}`, { name: box.name, value: product.price, source: "box_builder" });
    Analytics.addToCart(`box:${box.slug}`, box.name, product.price, 1, "Box Variety");
    toast({ title: "Box added to cart", description: `${box.name} — R${product.price.toLocaleString()}` });
    setPicks({});
    setAddons({});
    open();
  };

  return shell(
    <div className="mx-auto max-w-7xl">
      <Helmet>
        <title>{`${box.name} — Build Your Box | Tripplefour`}</title>
        <meta name="description" content={`${box.tagline} Pick any ${box.pick_count} from R${box.price}. Delivered across South Africa.`.slice(0, 160)} />
        <link rel="canonical" href={`https://tripplefourshophub.online/boxes/${box.slug}`} />
        <meta property="og:title" content={`${box.name} — Build Your Box | Tripplefour`} />
        <meta property="og:description" content={box.tagline} />
        <meta property="og:url" content={`https://tripplefourshophub.online/boxes/${box.slug}`} />
        {box.image_url && <meta property="og:image" content={`https://tripplefourshophub.online${box.image_url}`} />}
      </Helmet>

      <Link to="/boxes" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> All boxes
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="aspect-[4/3] overflow-hidden bg-secondary/40 hairline-border">
              <img src={box.image_url || bannerAsset.url} alt={`${box.name} — TRIPPLEFOUR box`} className="h-full w-full object-cover" width={1000} height={750} />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-primary">/ Box Variety</p>
              <h1 className="mt-2 font-display text-3xl font-bold uppercase leading-tight md:text-4xl">{box.name}</h1>
              <p className="mt-3 text-muted-foreground">{box.description || box.tagline}</p>
              <p className="mt-4 font-display text-3xl font-bold text-primary">R{box.price.toLocaleString()}</p>
              <p className="mt-1 text-sm text-muted-foreground">Includes any {box.pick_count} picks. Premium picks and add-ons cost extra.</p>
              {boxSoldOut && <p className="mt-3 text-sm font-bold uppercase tracking-widest text-destructive" role="status">This box is sold out</p>}
            </div>
          </div>

          <section className="mt-10" aria-labelledby="picks-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="picks-heading" className="font-display text-2xl font-bold uppercase">1. Fill your box</h2>
              <p className="text-sm font-semibold" role="status">
                {remaining > 0 ? `${picked} of ${box.pick_count} picked — choose ${remaining} more` : `All ${box.pick_count} picked`}
              </p>
            </div>
            <Progress value={(picked / box.pick_count) * 100} className="mt-3 h-1.5" aria-label="Box filled" />

            {pickGroups.length === 0 && (
              <p className="mt-6 text-sm text-muted-foreground">There is nothing to pick for this box right now. Please check back soon.</p>
            )}
            {pickGroups.map((group) => (
              <div key={group.category} className="mt-8">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.28em] text-primary">{group.category}</h3>
                <ul className="mt-1">
                  {group.items.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      qty={picks[item.id] ?? 0}
                      canAdd={remaining > 0 && !boxSoldOut}
                      priceLabel={item.price > 0 ? `+R${item.price.toLocaleString()}` : "Included"}
                      onChange={(next) => setPick(item.id, next)}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {addonItems.length > 0 && (
            <section className="mt-12" aria-labelledby="addons-heading">
              <h2 id="addons-heading" className="font-display text-2xl font-bold uppercase">2. Add extras</h2>
              <p className="mt-1 text-sm text-muted-foreground">Optional. These go in the same box.</p>
              <ul className="mt-3">
                {addonItems.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    qty={addons[item.id] ?? 0}
                    canAdd={!boxSoldOut && (addons[item.id] ?? 0) < MAX_ADDON_QTY}
                    priceLabel={`R${item.price.toLocaleString()} each`}
                    onChange={(next) => setAddon(item.id, next)}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start" aria-labelledby="summary-heading">
          <div className="bg-card p-6 hairline-border">
            <h2 id="summary-heading" className="font-display text-lg font-bold uppercase">Your box</h2>
            {picked === 0 && Object.keys(addons).length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Nothing chosen yet. Start picking on the left.</p>
            ) : (
              <ul className="mt-3 space-y-1.5 text-sm">
                {Object.entries(picks).map(([id, q]) => (
                  <li key={id} className="flex justify-between gap-3">
                    <span>{q}× {byId.get(id)?.name}</span>
                    {(byId.get(id)?.price ?? 0) > 0 && <span className="shrink-0 text-muted-foreground">+R{((byId.get(id)?.price ?? 0) * q).toLocaleString()}</span>}
                  </li>
                ))}
                {Object.entries(addons).map(([id, q]) => (
                  <li key={id} className="flex justify-between gap-3 text-muted-foreground">
                    <span>+ {q}× {byId.get(id)?.name}</span>
                    <span className="shrink-0">R{((byId.get(id)?.price ?? 0) * q).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-5 space-y-1.5 border-t border-border/60 pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Box</dt><dd>R{box.price.toLocaleString()}</dd></div>
              {upgrades > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Premium picks</dt><dd>R{upgrades.toLocaleString()}</dd></div>}
              {addonsTotal > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Extras</dt><dd>R{addonsTotal.toLocaleString()}</dd></div>}
              <div className="flex items-baseline justify-between pt-2">
                <dt className="font-semibold">Box total</dt>
                <dd className="font-display text-2xl font-bold text-primary" data-testid="box-total">R{total.toLocaleString()}</dd>
              </div>
            </dl>
            <Button
              size="lg"
              className="mt-5 h-12 w-full rounded-none text-xs font-semibold uppercase tracking-widest gold-gradient text-primary-foreground surface-3d hover:brightness-110"
              disabled={!ready}
              onClick={handleAdd}
            >
              {ready ? <><ShoppingCart className="mr-2 h-4 w-4" /> Add box to cart</> : boxSoldOut ? "Sold out" : `Choose ${remaining} more`}
            </Button>
            <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /> Delivery is worked out at checkout. Free on orders over R1200.
            </p>
          </div>
        </aside>
      </div>
    </div>,
  );
}
