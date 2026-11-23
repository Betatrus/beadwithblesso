import { createFileRoute } from "@tanstack/react-router";
import { QuoteForm } from "@/components/site/QuoteForm";

export const Route = createFileRoute("/custom-quote")({ staticData: { sitemap: true },
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { title: "Bespoke Beaded Bag Quote — BEADWITHBLESSO" },
      { name: "description", content: "Request a one-of-a-kind hand-beaded bag. Share your design, colours, size and references and chat directly with our artisan on WhatsApp." },
      { property: "og:title", content: "Request a Custom Quote — BEADWITHBLESSO" },
      { property: "og:description", content: "Your design, handmade bead by bead. Request a custom quote." },
    ],
  }),
  component: () => (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <div className="text-center">
        <span className="eyebrow">Bespoke atelier</span>
        <h1 className="mt-3 text-5xl text-primary">Request a custom quote</h1>
        <p className="mx-auto mt-4 max-w-lg text-muted-foreground">Describe your dream piece. When you send, WhatsApp opens with all your details ready for our artisan.</p>
      </div>
      <div className="mt-12 border border-border bg-card p-6 md:p-10"><QuoteForm /></div>
    </div>
  ),
});
