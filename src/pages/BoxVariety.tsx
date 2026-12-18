import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowRight, PackageOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useBoxes } from "@/hooks/useBoxes";
import bannerAsset from "@/assets/boxes/box-banner.jpg.asset.json";

const steps = [
  { n: "01", title: "Choose a box", text: "Each box has a price and a number of picks." },
  { n: "02", title: "Fill it your way", text: "Mix drinks, snacks, CBD and smokables, then add extras." },
  { n: "03", title: "Pay and we deliver", text: "Check out as usual. We pack it and send it to your door." },
];

export default function BoxVariety() {
  const { data: boxes, isLoading, isError, refetch } = useBoxes();

  return (
    <div className="flex min-h-screen flex-col">
      <Helmet>
        <title>Box Variety — Build Your Own Box | Tripplefour</title>
        <meta name="description" content="Build your own box of South African cold drinks, snacks, CBD edibles, CBD oil and smokables. Delivered nationwide." />
        <link rel="canonical" href="https://tripplefourshophub.online/boxes" />
        <meta property="og:title" content="Box Variety — Build Your Own Box | Tripplefour" />
        <meta property="og:description" content="Pick what goes in: cold drinks, snacks, CBD edibles, CBD oil and smokables. Delivered across South Africa." />
        <meta property="og:url" content="https://tripplefourshophub.online/boxes" />
        <meta property="og:image" content={`https://tripplefourshophub.online${bannerAsset.url}`} />
      </Helmet>
      <Navbar />
      <main className="flex-1">
        <section className="border-b border-border/60 px-4 py-14 sm:px-6 md:py-20">
          <div className="mx-auto max-w-7xl">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-primary">/ Box Variety</p>
            <h1 className="max-w-3xl text-balance font-display text-4xl font-bold uppercase leading-[0.98] md:text-6xl">
              One box. <span className="warm-gradient-text">Your mix.</span>
            </h1>
            <p className="mt-5 max-w-xl text-muted-foreground md:text-lg">
              Pick a box, choose what goes inside, and add extras if you want them. Everything arrives together in one delivery.
            </p>
            <ol className="mt-10 grid gap-6 sm:grid-cols-3">
              {steps.map((s) => (
                <li key={s.n} className="border-l border-primary/40 pl-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-primary">{s.n}</p>
                  <p className="mt-1 font-display text-lg font-bold uppercase">{s.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="px-4 py-14 sm:px-6" aria-labelledby="boxes-heading">
          <div className="mx-auto max-w-7xl">
            <h2 id="boxes-heading" className="mb-8 font-display text-2xl font-bold uppercase md:text-4xl">Available boxes</h2>

            {isLoading && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading boxes">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="aspect-[4/5] animate-pulse bg-secondary/40 hairline-border" />
                ))}
              </div>
            )}

            {isError && (
              <div className="hairline-border p-8 text-center" role="alert">
                <p className="font-display text-lg font-bold uppercase">We couldn't load the boxes</p>
                <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
                <Button className="mt-5 rounded-none" onClick={() => refetch()}>Try again</Button>
              </div>
            )}

            {boxes && boxes.length === 0 && (
              <div className="hairline-border p-10 text-center">
                <PackageOpen className="mx-auto h-10 w-10 text-muted-foreground/50" />
                <p className="mt-4 font-display text-lg font-bold uppercase">No boxes on sale right now</p>
                <p className="mt-2 text-sm text-muted-foreground">New boxes are on the way. Have a look at the shop in the meantime.</p>
                <Button asChild className="mt-5 rounded-none"><Link to="/shop">Go to the shop</Link></Button>
              </div>
            )}

            {boxes && boxes.length > 0 && (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {boxes.map((box) => {
                  const soldOut = box.stock <= 0;
                  return (
                    <li key={box.id}>
                      <Link to={`/boxes/${box.slug}`} className="group flex h-full flex-col bg-card hairline-border transition-colors hover:border-primary/60">
                        <div className="relative aspect-[4/3] overflow-hidden bg-secondary/40">
                          <img
                            src={box.image_url || bannerAsset.url}
                            alt={`${box.name} — a TRIPPLEFOUR box you fill yourself`}
                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                            loading="lazy"
                          />
                          {soldOut ? (
                            <span className="absolute left-3 top-3 bg-background/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-destructive">Sold out</span>
                          ) : box.stock <= 5 ? (
                            <span className="absolute left-3 top-3 bg-background/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary">Only {box.stock} left</span>
                          ) : null}
                        </div>
                        <div className="flex flex-1 flex-col p-5">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-primary">Pick any {box.pick_count}</p>
                          <h3 className="mt-1 font-display text-xl font-bold uppercase">{box.name}</h3>
                          <p className="mt-2 flex-1 text-sm text-muted-foreground">{box.tagline}</p>
                          <div className="mt-5 flex items-center justify-between">
                            <p className="font-display text-2xl font-bold text-primary">
                              <span className="mr-1 text-xs font-medium uppercase tracking-widest text-muted-foreground">from</span>
                              R{box.price.toLocaleString()}
                            </p>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground transition-colors group-hover:text-primary">
                              {soldOut ? "View" : "Build it"} <ArrowRight className="h-4 w-4" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
