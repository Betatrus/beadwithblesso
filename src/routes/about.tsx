import { createFileRoute, Link } from "@tanstack/react-router";
import craft from "@/assets/craft.jpg";
import bridal from "@/assets/bridal.jpg";
import { pageHead } from "@/lib/seo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  staticData: { sitemap: true },
  head: () => pageHead("About the Atelier", "Meet the artisans and careful handwork behind BEADWITHBLESSO's beaded bags and bridal pieces."),
  component: AboutPage,
});

function AboutPage() {
  return (
    <article className="mx-auto max-w-6xl px-6 py-14">
      <span className="eyebrow">Our atelier</span>
      <h1 className="mt-3 max-w-3xl text-5xl text-primary">Keepsakes made slowly, by hand</h1>
      <p className="mt-6 max-w-3xl text-lg leading-relaxed text-muted-foreground">BEADWITHBLESSO is an independent Nigerian atelier creating hand-beaded bags and bridal keepsakes. Each piece is finished bead by bead, with care for the craft and the moments it will be part of.</p>
      <img src={craft} alt="Hand-beading a piece in the BEADWITHBLESSO atelier" width={1600} height={1067} className="mt-10 max-h-[600px] w-full object-cover" />
      <div className="mt-12 grid gap-10 md:grid-cols-2 md:items-center">
        <div><h2 className="text-3xl text-primary">Made for your story</h2><p className="mt-4 leading-relaxed text-muted-foreground">From a favorite evening bag to a coordinated bridal party, we work with color, texture and thoughtful details to make pieces that feel personal and lasting.</p><Button asChild className="mt-6"><Link to="/bridal">Explore bridal design</Link></Button></div>
        <img src={bridal} alt="A bridal clutch from the atelier collection" width={1600} height={1008} loading="lazy" className="w-full object-cover" />
      </div>
    </article>
  );
}
