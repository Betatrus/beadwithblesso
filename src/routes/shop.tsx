import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { listProducts } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/site/ProductCard";

export const Route = createFileRoute("/shop")({ staticData: { sitemap: true },
  validateSearch: z.object({ q: z.string().optional() }),
  loader: () => listProducts(),
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { title: "Shop Handmade Beaded Bags — BEADWITHBLESSO" },
      { name: "description", content: "Browse hand-beaded clutches, minaudières, totes and bridal bags. Ready to ship or made to order in 7–15 working days." },
      { property: "og:title", content: "Shop Handmade Beaded Bags — BEADWITHBLESSO" },
      { property: "og:description", content: "Hand-beaded clutches, totes and bridal bags, shipped worldwide." },
    ],
  }),
  component: Shop,
});

const FILTERS = [
  { key: "all", label: "All" },
  { key: "bags", label: "Bags" },
  { key: "bridal", label: "Bridal" },
  { key: "ready", label: "Ready to ship" },
  { key: "made_to_order", label: "Made to order" },
];

function Shop() {
  const products = Route.useLoaderData();
  const { q } = Route.useSearch();
  const [f, setF] = useState("all");
  const shown = products.filter((p) => (!q || `${p.name} ${p.description}`.toLowerCase().includes(q.toLowerCase())) && (f === "all" || p.category === f || p.fulfillment === f));
  return (
    <div className="mx-auto max-w-7xl px-6 py-16">
      <div className="text-center">
        <span className="eyebrow">The collection</span>
        <h1 className="mt-3 text-5xl text-primary">Shop</h1>
      </div>
      <div className="mt-10 flex flex-wrap justify-center gap-2">
        {FILTERS.map((x) => (
          <Button variant="outline" key={x.key} onClick={() => setF(x.key)}
            className={`border px-4 py-2 text-xs uppercase tracking-[0.2em] ${f === x.key ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-gold"}`}>
            {x.label}
          </Button>
        ))}
      </div>
      <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
        {shown.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      {!shown.length && <p className="mt-12 text-center text-muted-foreground">No pieces here yet.</p>}
    </div>
  );
}
