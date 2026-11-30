import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import hero from "@/assets/hero.jpg";
import bridal from "@/assets/bridal.jpg";
import craft from "@/assets/craft.jpg";
import { listProducts } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/site/ProductCard";
import { neon } from "@/integration-neon/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SITE, whatsappLink } from "@/lib/site";

export const Route = createFileRoute("/")({ staticData: { sitemap: true },
  loader: () => listProducts(),
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { title: "BEADWITHBLESSO — Luxury Hand-Beaded Bags & Bridal and Bridesmaids Bouquet" },
      { name: "description", content: "Shop luxury handmade beaded clutches, totes and bridal bouquets. Ready-to-ship and made-to-order pieces shipped worldwide." },
      { property: "og:title", content: "BEADWITHBLESSO — Luxury Hand-Beaded Bags" },
      { property: "og:description", content: "Handmade beaded bags and Bridal and Bridesmaids Bouquet from our atelier, shipped worldwide." },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify([
          { "@context": "https://schema.org", "@type": "Organization", name: SITE.name, email: SITE.email, sameAs: Object.values(SITE.socials) },
          { "@context": "https://schema.org", "@type": "LocalBusiness", name: SITE.name, description: SITE.tagline, email: SITE.email, telephone: `+${SITE.whatsapp}`, address: { "@type": "PostalAddress", addressCountry: "NG" } },
        ]),
      },
    ],
  }),
  component: Home,
});

function Home() {
  const products = Route.useLoaderData();
  const best = products.filter((p) => p.is_best_seller).slice(0, 4);
  return (
    <>
      <section className="relative h-[78vh] min-h-[520px] overflow-hidden">
        <img src={hero} alt="Hand-beaded ultramarine and gold clutch on pearl silk" width={1920} height={1088} className="absolute inset-0 h-full w-full object-cover object-right" />
        <div className="absolute inset-0 hero-scrim" />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center px-6 text-primary-foreground">
          <span className="eyebrow">The Atelier Collection</span>
          <h1 className="mt-4 w-full max-w-3xl text-3xl leading-[1.05] text-primary-foreground sm:text-5xl md:text-6xl">BEADWITHBLESSO</h1>
          <p className="mt-5 max-w-md text-primary-foreground">Heirloom beaded bags and bridal and bridesmaids design, crafted slowly for the moments you'll remember forever.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild className="h-auto min-h-12 max-w-full whitespace-normal px-5 py-3 text-center uppercase tracking-[0.15em] sm:px-8 sm:tracking-[0.25em]"><Link to="/shop">Shop the collection</Link></Button>
            <Button asChild variant="outline" className="h-auto min-h-12 max-w-full whitespace-normal border-gold bg-transparent px-6 py-3 text-center text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/bridal">Bridal and Bridesmaids Bouquet</Link></Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center">
          <span className="eyebrow">Most loved</span>
          <h2 className="mt-3 text-4xl text-primary">Best Sellers</h2>
          <div className="gold-rule mx-auto mt-5 w-40" />
        </div>
        <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
          {best.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
        <div className="mt-12 text-center"><Link to="/shop" className="text-xs uppercase tracking-[0.3em] text-primary underline-offset-8 hover:underline">View all pieces</Link></div>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-7xl items-center md:grid-cols-2">
          <img src={bridal} alt="Bride holding a pearl-beaded bridal clutch" loading="lazy" width={1600} height={1008} className="h-full max-h-[620px] w-full object-cover" />
          <div className="min-w-0 px-6 py-16 md:px-16">
            <span className="eyebrow">Bridal Bouquets / Bridesmaid</span>
            <h2 className="mt-4 text-4xl md:text-5xl">A private bridal consultation</h2>
            <p className="mt-5 opacity-80">From your vow-day pouch to matching bridesmaid clutches, we design around your gown, palette and story. Book a one-to-one consultation with our artisan.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="h-auto min-h-12 max-w-full whitespace-normal bg-gold px-5 py-3 text-center uppercase tracking-[0.15em] text-ink hover:bg-gold/90"><Link to="/bridal">Begin your inquiry</Link></Button>
              <Button asChild variant="outline" className="h-auto min-h-12 max-w-full whitespace-normal border-primary-foreground/40 bg-transparent px-5 py-3 text-center uppercase tracking-[0.1em] text-primary-foreground hover:bg-primary-foreground/10">
                <a href={whatsappLink("Hello! I'd love to book a bridal consultation.")} target="_blank" rel="noreferrer">WhatsApp the artisan</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 md:grid-cols-2">
        <div>
          <span className="eyebrow">Our craftsmanship</span>
          <h2 className="mt-4 text-4xl text-primary md:text-5xl">Slow luxury, stitched with intention</h2>
          <p className="mt-6 text-muted-foreground">Each BEADWITHBLESSO piece begins as a sketch and thousands of hand-selected beads. Our artisan threads, couches and secures every one by hand — a single clutch can take days of focused work.</p>
          <p className="mt-4 text-muted-foreground">Ready-to-ship pieces leave the atelier within days. Made-to-order designs are created for you in 7–15 working days.</p>
          <Button asChild variant="outline" className="mt-8 h-12 border-gold uppercase tracking-[0.25em]"><Link to="/custom-quote">Request a Custom Quote</Link></Button>
        </div>
        <img src={craft} alt="Artisan hands hand-beading a royal blue and gold bag" loading="lazy" width={1200} height={1200} className="aspect-square w-full object-cover" />
      </section>

      <Reviews />
      <Community />
    </>
  );
}

function Community() {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const name = String(f.get("name") || "").trim();
    const email = String(f.get("email") || "").trim();
    const phone = String(f.get("phone") || "").trim();
    if (!name || !email) { toast.error("Please add your name and email."); return; }
    setBusy(true);
    const { error } = await neon.from("leads").insert({ kind: "community", name, email, phone: phone || null });
    setBusy(false);
    if (error) { toast.error("Could not join right now — please try again."); return; }
    form.reset(); setOpen(false);
    toast.success("Welcome to the BEADWITHBLESSO community ✨");
  }
  return (
    <section className="bg-secondary">
      <div className="mx-auto max-w-4xl px-6 py-20 text-center">
        <span className="eyebrow">The inner circle</span>
        <h2 className="mt-3 text-4xl text-primary md:text-5xl">Join the BEADWITHBLESSO Private Circle</h2>
        <p className="mx-auto mt-4 max-w-lg text-muted-foreground">Early access to handcrafted bag drops, limited bridal releases, and styling previews.</p>
        <Button onClick={() => setOpen(true)} className="mt-8 h-12 rounded-full px-8">Join Our Community</Button>
        <Dialog open={open} onOpenChange={setOpen}><DialogContent>
          <DialogTitle className="font-display text-3xl text-primary">Join the Private Circle</DialogTitle><DialogDescription>Handcrafted releases, shared with you first.</DialogDescription>
          <form onSubmit={submit} className="grid gap-4">
            <div><Label htmlFor="vip-name">Full Name</Label><Input id="vip-name" name="name" required maxLength={200} /></div>
            <div><Label htmlFor="vip-email">Email Address</Label><Input id="vip-email" name="email" type="email" required maxLength={255} /></div>
            <div><Label htmlFor="vip-phone">WhatsApp Number</Label><Input id="vip-phone" name="phone" type="tel" required minLength={5} maxLength={40} /></div>
            <Button disabled={busy} className="h-12 rounded-full">{busy ? "Joining…" : "Join the Circle"}</Button>
          </form>
        </DialogContent></Dialog>
      </div>
    </section>
  );
}

// Sample testimonials until the owner supplies real customer reviews.
const REVIEWS = [
  { name: "Adaeze O.", place: "Lagos", text: "My bridal clutch was the most complimented piece on my wedding day. Every bead is perfect." },
  { name: "Charlotte M.", place: "London", text: "Arrived beautifully packaged via DHL. The craftsmanship is even better in person." },
  { name: "Ama K.", place: "Accra", text: "Ordered matching bridesmaid bags — the artisan was so patient on WhatsApp with every detail." },
];

function Reviews() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-20">
      <div className="text-center"><span className="eyebrow">Kind words</span><h2 className="mt-3 text-4xl text-primary">What Our Customers Are Saying</h2><div className="gold-rule mx-auto mt-5 w-40" /></div>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {REVIEWS.map((r) => (
          <figure key={r.name} className="rounded-lg border border-border bg-card p-8">
            <div className="text-gold" aria-label="5 out of 5 stars" role="img">★★★★★</div>
            <blockquote className="mt-4 font-display text-xl leading-snug text-primary">{r.text}</blockquote>
            <figcaption className="mt-5 text-xs uppercase tracking-[0.2em] text-muted-foreground"><span>{r.name}</span><span className="mt-1 block text-muted-foreground/80">{r.place}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

