import { createFileRoute } from "@tanstack/react-router";
import bridal from "@/assets/bridal.jpg";
import { QuoteForm } from "@/components/site/QuoteForm";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/lib/site";

const FAQ = [
  { q: "How early should I book my bridal bag?", a: "We recommend reaching out 6–10 weeks before your wedding. Made-to-order pieces take 7–15 working days, plus shipping and time for any adjustments." },
  { q: "Can you match my gown or wedding colours?", a: "Yes. Share photos of your gown, fabric swatches or colour palette and we'll design the beading around them." },
  { q: "Do you make matching bridesmaid bags?", a: "Absolutely — we create coordinated sets for bridesmaids, with optional monograms or individual colour accents." },
  { q: "Do you ship internationally?", a: "Yes. GUO and DHL are our delivery partners. Available delivery options and prices appear after you select your destination at checkout." },
];

export const Route = createFileRoute("/bridal")({ staticData: { sitemap: true },
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { title: "Bridal and Bridesmaids Bouquet — BEADWITHBLESSO" },
      { name: "description", content: "Hand-beaded bridal bouquets, clutches and matching bridesmaid pieces. Book a private consultation on WhatsApp." },
      { property: "og:title", content: "Bridal and Bridesmaids Bouquet — BEADWITHBLESSO" },
      { property: "og:description", content: "Bespoke hand-beaded bridal bags designed around your gown and story." },
    ],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }),
    }],
  }),
  component: Bridal,
});

function Bridal() {
  return (
    <>
      <section className="relative h-[60vh] min-h-[420px] overflow-hidden">
        <img src={bridal} alt="Bride with a pearl-beaded bridal clutch" width={1600} height={1008} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 hero-scrim" />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-6 pb-14 text-primary-foreground">
          <span className="eyebrow">Bridal Bouquets / Bridesmaid</span>
          <h1 className="mt-3 max-w-2xl text-5xl md:text-6xl">Bridal and Bridesmaids Bouquet</h1>
        </div>
      </section>
      <section className="mx-auto grid max-w-7xl gap-14 px-6 py-20 md:grid-cols-[1fr_1.2fr]">
        <div>
          <h2 className="text-3xl text-primary">Your bridal consultation</h2>
          <p className="mt-4 text-muted-foreground">Custom bridal bags, bracelets and beaded costumes, coordinated for you and your bridesmaids. Tell us about your gown, your palette and your bridal party. Our artisan will sketch a design, recommend beads and finishes, and confirm a timeline and price with you personally on WhatsApp.</p>
          <ol className="mt-8 space-y-4 text-sm">
            {["Share your vision & references", "Receive a design proposal and quote", "Approve and receive your secure payment link", "Your piece is handmade and shipped to you"].map((s, i) => (
              <li key={s} className="flex gap-4"><span className="font-display text-2xl text-gold">0{i + 1}</span><span className="pt-1.5">{s}</span></li>
            ))}
          </ol>
          <Button asChild variant="outline" className="mt-8 h-12 border-gold uppercase tracking-[0.2em]">
            <a href={whatsappLink("Hello! I'd love to book a bridal consultation.")} target="_blank" rel="noreferrer">Chat on WhatsApp</a>
          </Button>
        </div>
        <div className="border border-border bg-card p-6 md:p-10">
          <h2 className="mb-6 text-2xl">Bridal inquiry</h2>
          <QuoteForm kind="bridal" />
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-6 pb-8">
        <h2 className="text-center text-3xl text-primary">Questions brides ask</h2>
        <div className="mt-8 divide-y divide-border border-y border-border">
          {FAQ.map((f) => (
            <details key={f.q} className="py-5"><summary className="cursor-pointer font-display text-xl">{f.q}</summary><p className="mt-3 text-muted-foreground">{f.a}</p></details>
          ))}
        </div>
      </section>
    </>
  );
}
