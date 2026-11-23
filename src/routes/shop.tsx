import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { listProducts } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/site/ProductCard";
import { madeToOrder } from "@/lib/pricing";

const CATEGORY_VALUES = ["beaded-accessories", "beaded-bags", "beaded-bralet"] as const;
const CATEGORIES = [
  { key: "beaded-accessories", label: "Beaded Accessories" },
  { key: "beaded-bags", label: "Beaded Bags" },
  { key: "beaded-bralet", label: "Beaded Bralet" },
] as const;
const FULFILMENT_FILTERS = [
  { key: "all", label: "All fulfilment" },
  { key: "ready", label: "Ready to ship" },
  { key: "made_to_order", label: "Made to order" },
] as const;

export const Route = createFileRoute("/shop")({
  staticData: { sitemap: true },
  validateSearch: z.object({ q: z.string().optional(), category: z.enum(CATEGORY_VALUES).optional() }),
  loader: () => listProducts(),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Shop Beaded Accessories, Bags & Bralet — BEADWITHBLESSO" },
      { name: "description", content: "Shop hand-beaded accessories, bags and bralet from BEADWITHBLESSO. Choose ready-to-ship inventory or made-to-order pieces." },
      { property: "og:title", content: "Shop Beaded Accessories, Bags & Bralet — BEADWITHBLESSO" },
      { property: "og:description", content: "Hand-beaded accessories, bags and bralet from our atelier." },
    ],
  }),
  component: Shop,
});

function Shop() {
  const products = Route.useLoaderData();
  const { q, category } = Route.useSearch();
  const navigate = useNavigate();
  const [fulfilment, setFulfilment] = useState<(typeof FULFILMENT_FILTERS)[number]["key"]>("all");
  const selectedCategory = category ?? "all";
  const shown = products.filter((product) => {
    const matchesSearch = !q || `${product.name} ${product.description}`.toLowerCase().includes(q.toLowerCase());
    const matchesCategory = selectedCategory === "all" || product.category === selectedCategory;
    const matchesFulfilment = fulfilment === "all" || product.variants.some((variant) => fulfilment === "made_to_order" ? madeToOrder(product, variant) : !madeToOrder(product, variant));
    return matchesSearch && matchesCategory && matchesFulfilment;
  });

  function selectCategory(next: string) {
    void navigate({ to: "/shop", search: { q, category: next === "all" ? undefined : next as (typeof CATEGORY_VALUES)[number] } });
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-16">
      <div className="text-center">
        <span className="eyebrow">The collection</span>
        <h1 className="mt-3 text-5xl text-primary">Shop</h1>
      </div>
      <div className="mt-10 flex flex-wrap justify-center gap-2" aria-label="Product categories">
        <Button variant="outline" onClick={() => selectCategory("all")} className={`border px-4 py-2 text-xs uppercase tracking-[0.15em] ${selectedCategory === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-gold"}`}>All categories</Button>
        {CATEGORIES.map((item) => <Button variant="outline" key={item.key} onClick={() => selectCategory(item.key)} className={`border px-4 py-2 text-xs uppercase tracking-[0.15em] ${selectedCategory === item.key ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-gold"}`}>{item.label}</Button>)}
      </div>
      <div className="mt-5 flex flex-wrap justify-center gap-2" aria-label="Fulfilment options">
        {FULFILMENT_FILTERS.map((item) => <Button variant="outline" key={item.key} onClick={() => setFulfilment(item.key)} className={`border px-4 py-2 text-xs uppercase tracking-[0.12em] ${fulfilment === item.key ? "border-gold bg-gold text-ink" : "border-border hover:border-gold"}`}>{item.label}</Button>)}
      </div>
      <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
        {shown.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
      {!shown.length && <p className="mt-12 text-center text-muted-foreground">No pieces in this selection yet.</p>}
    </div>
  );
}