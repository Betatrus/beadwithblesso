import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { listProducts } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/site/ProductCard";

const CATEGORY_VALUES = ["beaded-accessories", "beaded-bags", "beaded-bralet"] as const;

export const Route = createFileRoute("/shop")({
  staticData: { sitemap: true },
  validateSearch: z.object({ q: z.string().optional(), category: z.enum(CATEGORY_VALUES).optional() }),
  loader: () => listProducts(),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Shop Beaded Accessories, Bags & Bralet — BEADWITHBLESSO" },
      { name: "description", content: "Browse hand-beaded accessories, bags and bralet from BEADWITHBLESSO, crafted for life's special moments." },
      { property: "og:title", content: "Shop Beaded Accessories, Bags & Bralet — BEADWITHBLESSO" },
      { property: "og:description", content: "Hand-beaded accessories, bags and bralet from our atelier." },
    ],
  }),
  component: Shop,
});

function Shop() {
  const products = Route.useLoaderData();
  const { q, category } = Route.useSearch();
  const selectedCategory = category ?? "all";
  const shown = products.filter((product) => {
    const matchesSearch = !q || `${product.name} ${product.description}`.toLowerCase().includes(q.toLowerCase());
    const matchesCategory = selectedCategory === "all" || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });


  return (
    <div className="mx-auto max-w-7xl px-6 py-16">
      <div className="text-center">
        <span className="eyebrow">The collection</span>
        <h1 className="mt-3 text-5xl text-primary">Shop</h1>
      </div>
      <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
        {shown.map((product) => <ProductCard key={product.id} product={product} />)}
      </div>
      {!shown.length && <p className="mt-12 text-center text-muted-foreground">No pieces in this selection yet.</p>}
    </div>
  );
}