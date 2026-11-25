import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { getProduct, listRates } from "@/lib/catalog.functions";
import { useStore } from "@/lib/store";
import { COUNTRIES, CURRENCIES, formatMoney, priceIn, fixedPrice, madeToOrder, shippingCost } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { BagConfirmation } from "@/components/site/BagConfirmation";
import { QuoteForm } from "@/components/site/QuoteForm";
import { SITE, whatsappLink } from "@/lib/site";

export const Route = createFileRoute("/product/$slug")({ staticData: { sitemap: true },
  loader: async ({ params }) => {
    const [product, rates] = await Promise.all([getProduct({ data: params.slug }), listRates()]);
    if (!product) throw notFound();
    return { product, rates };
  },
  head: ({ loaderData }) => {
    const p = loaderData?.product;
    if (!p) return { meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },{ title: "Piece unavailable — BEADWITHBLESSO" }, { name: "robots", content: "noindex" }] };
    const desc = p.description.slice(0, 155);
    return {
      meta: [
        { title: `${p.name} — BEADWITHBLESSO` },
        { name: "description", content: desc },
        { property: "og:title", content: `${p.name} — BEADWITHBLESSO` },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      scripts: [{
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description,
          brand: { "@type": "Brand", name: SITE.name }, color: p.variants.map((v) => v.color_name).join(", "),
          offers: CURRENCIES.filter(c => fixedPrice(p, c) !== null).map((c) => ({
            "@type": "Offer", priceCurrency: c, price: priceIn(p, c),
            availability: p.variants.some(v => !madeToOrder(p, v)) ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
          })),
        }),
      }],
    };
  },
  notFoundComponent: () => (
    <div className="py-32 text-center"><h1 className="text-4xl">This piece has found its home</h1>
      <Link to="/shop" className="mt-6 inline-block underline">Back to the shop</Link></div>
  ),
  component: ProductPage,
});

function ProductPage() {
  const { product: p, rates } = Route.useLoaderData();
  const { currency, country, setCountry, add } = useStore();
  const [vi, setVi] = useState(0);
  const [img, setImg] = useState(0);
  const [showQuote, setShowQuote] = useState(false);
  const [bagOpen, setBagOpen] = useState(false);
  const v = p.variants[vi];
  const mto = madeToOrder(p, v);
  const available = !!v && fixedPrice(p, currency, country) !== null;
  const ship = shippingCost(rates, country, Number(p.weight_kg), currency);

  function addToBag() {
    if (!v) return;
    add({
      variant_id: v.id, product_slug: p.slug, name: p.name, color: v.color_name, image: v.images[0] ?? null, qty: 1,
      weight_kg: Number(p.weight_kg), fulfillment: mto ? "made_to_order" : "ready",
      prices: p,
    });
    setBagOpen(true);
  }

  return (
    <>
    <div className="mx-auto max-w-7xl px-6 py-12">
      <div className="grid gap-12 md:grid-cols-2">
        <div>
          <div className="aspect-[4/5] overflow-hidden bg-secondary">
            {v?.images[img] && <img src={v.images[img]} alt={`${p.name} in ${v.color_name}`} width={1000} height={1250} className="h-full w-full object-cover" />}
          </div>
          {v && v.images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {v.images.map((src, i) => (
                <button key={src} onClick={() => setImg(i)} className={`h-20 w-16 overflow-hidden border ${i === img ? "border-gold" : "border-transparent"}`}>
                  <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <span className="eyebrow">{mto ? "Made to order" : "Ready to ship"}</span>
          <h1 className="mt-3 text-4xl text-primary md:text-5xl">{p.name}</h1>
          <p className="mt-4 text-2xl">{fixedPrice(p, currency, country) === null ? "Price on request" : formatMoney(priceIn(p, currency, country), currency)}</p>
          <div className="gold-rule my-6" />
          <p className="leading-relaxed text-muted-foreground">{p.description}</p>

          {p.has_variants && <div className="mt-8">
            <p className="text-xs uppercase tracking-[0.2em]">Colour — <span className="text-muted-foreground">{v?.color_name}</span></p>
            <div className="mt-3 flex gap-3">
              {p.variants.map((x, i) => (
                <button key={x.id} title={x.color_name} aria-label={`View ${x.color_name}`} aria-pressed={i === vi} onClick={() => { setVi(i); setImg(0); }}
                  className={`h-20 w-16 overflow-hidden rounded-md border-2 bg-secondary ${i === vi ? "border-gold" : "border-transparent"} ${!x.in_stock && !mto ? "opacity-50" : ""}`}>
                  {x.images[0] ? <img src={x.images[0]} alt={x.color_name} loading="lazy" className="h-full w-full object-cover" /> : <span className="block h-full w-full" style={{ backgroundColor: x.color_hex }} />}
                </button>
              ))}
            </div>
            {!mto && v && <p className="mt-2 text-xs text-muted-foreground">{v.in_stock ? "In stock — ships within 1–3 working days" : "Handcrafted on order: 7–15 working days"}</p>}
          </div>}

          <dl className="mt-8 grid gap-3 border-y border-border py-6 text-sm">
            {mto && <div className="flex justify-between"><dt>Production time</dt><dd>{p.production_days_min}–{p.production_days_max} working days</dd></div>}
            {p.dimensions && <div className="flex justify-between"><dt>Dimensions</dt><dd>{p.dimensions}</dd></div>}
            <div className="flex items-center justify-between gap-4">
              <dt>Shipping to</dt>
              <dd className="flex items-center gap-2">
                <select aria-label="Destination" value={country} onChange={(e) => setCountry(e.target.value)} className="border border-border bg-transparent px-2 py-1 text-xs">
                  {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </select>
                <span>{ship ? `${ship.carrier} · ${formatMoney(ship.amount, currency)}` : "On request"}</span>
              </dd>
            </div>
          </dl>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <Button disabled={!available} onClick={addToBag} variant="outline" className="h-12 border-primary uppercase tracking-[0.2em]">Add to bag</Button>
            <Button disabled={!available} onClick={addToBag} className="h-12 uppercase tracking-[0.2em]">{mto ? "Order now" : "Buy now"}</Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs uppercase tracking-[0.2em]">
            <button onClick={() => setShowQuote((s) => !s)} className="text-primary underline underline-offset-4">Request a custom version</button>
            <a href={whatsappLink(`Hello! I'm interested in the ${p.name} (${v?.color_name}).`)} target="_blank" rel="noreferrer" className="text-gold underline underline-offset-4">Ask on WhatsApp</a>
          </div>
          {showQuote && <div className="mt-8 border border-border bg-card p-6"><QuoteForm productName={p.name} /></div>}
        </div>
      </div>
    </div>
    <BagConfirmation open={bagOpen} onOpenChange={setBagOpen} name={`${p.name} · ${v?.color_name ?? ""}`} />
    </>
  );
}
