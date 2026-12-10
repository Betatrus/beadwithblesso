import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";
import { listRates } from "@/lib/catalog.functions";
import { createOrder } from "@/lib/orders.functions";
import { useStore } from "@/lib/store";
import { COUNTRIES, formatMoney, priceIn, shippingOptions } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { whatsappLink } from "@/lib/site";

export const Route = createFileRoute("/cart")({ staticData: { sitemap: false },
  loader: () => listRates(),
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
      { title: "Your Bag & Checkout — BEADWITHBLESSO" },
      { name: "description", content: "Review your hand-beaded pieces, calculate shipping and check out." },
      { property: "og:title", content: "Your Bag — BEADWITHBLESSO" },
      { property: "og:description", content: "Review your pieces and shipping." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Cart,
});

function Cart() {
  const rates = Route.useLoaderData();
  const { cart, setQty, currency, country, setCountry, clear } = useStore();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [selectedCarrier,setSelectedCarrier]=useState("");
  const subtotal = cart.reduce((s, l) => s + priceIn(l.prices, currency, country) * l.qty, 0);
  const weight = cart.reduce((s, l) => s + l.weight_kg * l.qty, 0);
  const shippingQuotes = shippingOptions(rates, country, weight, currency);
  const ship = shippingQuotes.find(option=>option.carrier===selectedCarrier)||shippingQuotes[0]||null;
  useEffect(()=>{setSelectedCarrier(shippingQuotes[0]?.carrier||'')},[country,weight,currency,rates]);
  const countryMap = new Map(COUNTRIES);
  for (const rate of rates) if (rate.destination_country && !countryMap.has(rate.destination_country)) countryMap.set(rate.destination_country, rate.destination_country);
  const destinationCountries = [...countryMap.entries()];

  async function checkout(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) || "").trim();
    setBusy(true);
    try {
      const { token } = await createOrder({
        data: {
          currency, country, carrier:ship?.carrier, items: cart.map((l) => ({ variant_id: l.variant_id, qty: l.qty })),
          customer_name: g("name"), customer_email: g("email"), customer_phone: g("phone"), address: g("address"), notes: g("notes") || undefined,
        },
      });
      clear();
      navigate({ to: "/checkout/$token", params: { token } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not place order");
    } finally {
      setBusy(false);
    }
  }

  if (!cart.length)
    return (
      <div className="py-32 text-center">
        <h1 className="text-4xl text-primary">Your bag is empty</h1>
        <Button asChild className="mt-8 h-12 px-8 uppercase tracking-[0.2em]"><Link to="/shop">Discover the collection</Link></Button>
      </div>
    );

  return (
    <div className="mx-auto grid max-w-7xl gap-12 px-6 py-14 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <h1 className="text-4xl text-primary">Your bag</h1>
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {cart.map((l) => (
            <li key={l.variant_id} className="flex gap-4 py-5">
              {l.image && <img src={l.image} alt={l.name} className="h-28 w-24 object-cover" />}
              <div className="flex-1">
                <p className="font-display text-xl">{l.name}</p>
                <p className="text-xs uppercase tracking-[0.15em] text-muted-foreground">{l.color} · {l.fulfillment === "made_to_order" ? "Made to order (7–15 working days)" : "Ready to ship"}</p>
                <div className="mt-3 flex items-center gap-3">
                  <button aria-label="Decrease" onClick={() => setQty(l.variant_id, l.qty - 1)} className="border border-border p-1"><Minus className="h-3 w-3" /></button>
                  <span className="w-6 text-center text-sm">{l.qty}</span>
                  <button aria-label="Increase" onClick={() => setQty(l.variant_id, Math.min(20, l.qty + 1))} className="border border-border p-1"><Plus className="h-3 w-3" /></button>
                </div>
              </div>
              <p className="text-sm">{formatMoney(priceIn(l.prices, currency, country) * l.qty, currency)}</p>
            </li>
          ))}
        </ul>
      </div>
      <form onSubmit={checkout} className="h-fit border border-border bg-card p-6">
        <h2 className="text-2xl">Delivery & payment</h2>
        <div className="mt-6 grid gap-4">
          <div><Label htmlFor="c-country">Destination country</Label>
            <select id="c-country" value={countryMap.has(country) ? country : ""} onChange={(e) => setCountry(e.target.value)} className="mt-1 h-10 w-full border border-input bg-background px-3 text-sm">
              <option value="" disabled>Choose your delivery country</option>
              {destinationCountries.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select></div>
          <div><Label htmlFor="c-name">Full name</Label><Input id="c-name" name="name" required maxLength={200} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="c-email">Email</Label><Input id="c-email" name="email" type="email" required maxLength={255} /></div>
            <div><Label htmlFor="c-phone">Phone / WhatsApp</Label><Input id="c-phone" name="phone" required minLength={5} maxLength={40} /></div>
          </div>
          <div><Label htmlFor="c-address">Delivery address</Label><Textarea id="c-address" name="address" required minLength={5} maxLength={1000} rows={3} /></div>
          <div><Label htmlFor="c-notes">Order notes (optional)</Label><Input id="c-notes" name="notes" maxLength={2000} /></div>
        </div>
        <dl className="mt-6 space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(subtotal, currency)}</dd></div>
          <div className="space-y-2"><dt>Shipping · {weight.toFixed(2)} kg</dt><dd className="space-y-2">{shippingQuotes.length?shippingQuotes.map((option,index)=><label key={option.carrier} className="flex cursor-pointer items-center justify-between gap-3 rounded border p-3"><span className="flex items-center gap-2"><input type="radio" name="shipping-carrier" value={option.carrier} checked={ship?.carrier===option.carrier} onChange={()=>setSelectedCarrier(option.carrier)}/><span><span className="block font-medium">{option.carrier}{option.carrier==="DHL"?" · Faster":""}</span><span className="text-xs text-muted-foreground">{option.transit_days_min&&option.transit_days_max?`${option.transit_days_min}–${option.transit_days_max} days`:"Delivery timing from partner"}{index===0?<span className="ml-2 font-medium text-primary">Recommended · lowest price</span>:null}</span></span></span><span className="font-medium">{formatMoney(option.amount,currency)}</span></label>):<span className="text-sm text-muted-foreground">We do not currently have a confirmed shipping rate for this destination. <a className="underline text-primary" href={whatsappLink("Hello, I need shipping assistance for delivery to "+country+".")} target="_blank" rel="noreferrer">Contact customer care</a>.</span>}</dd></div>
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3 font-display text-2xl font-semibold text-primary"><dt>Total to pay</dt><dd className="text-right">{formatMoney(subtotal + (ship?.amount ?? 0), currency)}</dd></div>
        </dl>
        <p className="mt-5 text-sm text-muted-foreground">Online payment is not available yet, so orders cannot be placed here just now.</p>
        <Button disabled className="mt-3 h-12 w-full uppercase tracking-[0.2em]">Place order</Button>
        <Button asChild variant="outline" className="mt-3 h-12 w-full"><Link to="/shop">Return to shopping</Link></Button>
      </form>
    </div>
  );
}
