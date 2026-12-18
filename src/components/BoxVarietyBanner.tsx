import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import bannerAsset from "@/assets/boxes/box-banner.jpg.asset.json";

export default function BoxVarietyBanner() {
  return (
    <section className="relative overflow-hidden border-t border-border/60" aria-labelledby="box-variety-banner-title">
      <div className="relative min-h-[440px] w-full md:min-h-[480px]">
        <img
          src={bannerAsset.url}
          alt="Open TRIPPLEFOUR box packed with cold drinks, snacks, CBD oil, gummies and rolling accessories"
          className="absolute inset-0 h-full w-full object-cover object-[78%_center]"
          width={1600}
          height={686}
          loading="lazy"
          decoding="async"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/10 md:via-background/60 md:to-transparent" />
        <div className="relative mx-auto flex min-h-[440px] max-w-7xl flex-col justify-center px-4 py-14 sm:px-6 md:min-h-[480px]">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-primary">/ New — Box Variety</p>
          <h2 id="box-variety-banner-title" className="max-w-xl text-balance font-display text-4xl font-bold uppercase leading-[0.98] md:text-6xl">
            Build your own <span className="warm-gradient-text">box</span>.
          </h2>
          <p className="mt-5 max-w-md text-base text-muted-foreground md:text-lg">
            Cold drinks, local snacks, CBD edibles, CBD oil and smokables — you pick what goes in, we pack it in matte black and deliver it.
          </p>
          <div className="mt-8">
            <Button asChild size="lg" className="h-12 rounded-none px-8 text-xs font-semibold uppercase tracking-widest gold-gradient text-primary-foreground surface-3d hover:brightness-110">
              <Link to="/boxes">Build your box <ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
