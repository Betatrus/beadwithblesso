import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { getOrder, submitAttribution } from "@/lib/orders.functions";
import { useServerFn } from '@tanstack/react-start';
import { formatMoney, type Currency } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { SITE, whatsappLink } from "@/lib/site";

export const Route = createFileRoute("/checkout/$token")({ staticData: { sitemap: false },
  loader: async ({ params }) => {
    const order = await getOrder({ data: params.token });
    if (!order) throw notFound();
    return order;
  },
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },{ title: "Secure Checkout — BEADWITHBLESSO" }, { name: "description", content: "Private order checkout and verified purchase details." }, { property: "og:title", content: "Secure Checkout — BEADWITHBLESSO" }, { property: "og:description", content: "Private order checkout and purchase details." }, { name: "robots", content: "noindex, nofollow" }] }),
  notFoundComponent: () => <div className="py-32 text-center text-2xl">This checkout link is not valid.</div>,
  component: Checkout,
});

const SOURCES = ["Instagram", "TikTok", "Facebook", "Google search", "A friend or family", "WhatsApp", "Wedding vendor", "Other"];

function Checkout() {
  const o = Route.useLoaderData();
  const cur = o.currency as Currency;
  const items = (o.items as { name: string; color?: string; qty: number; unit_price: number; timeline?: string; description?: string }[]) ?? [];
  const [step, setStep] = useState<"pay" | "survey" | "review">(["pending", "processing", "completed"].includes(o.status) ? o.attribution ? "review" : "survey" : "pay");
  const submit = useServerFn(submitAttribution);
  const [busy, setBusy] = useState(false);
  async function answer(a: string) {
    setBusy(true);
    try { await submit({ data: { token: o.token, attribution: a } }); setStep("review"); }
    catch { toast.error("Your answer could not be saved. Please try again."); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <span className="eyebrow">Secure checkout</span>
      <h1 className="mt-2 text-4xl text-primary">{o.customer_name ? `For ${o.customer_name}` : "Your order"}</h1>
      <ul className="mt-8 divide-y divide-border border-y border-border">
        {items.map((i, k) => (
          <li key={k} className="flex justify-between py-4 text-sm">
            <span><span className="font-display text-lg">{i.name}</span>{i.color && ` · ${i.color}`} × {i.qty}
              {(i.timeline || i.description) && <span className="block text-xs text-muted-foreground">{i.description || i.timeline}</span>}</span>
            <span>{formatMoney(i.unit_price * i.qty, cur)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between"><dt>Shipping {o.carrier && `(${o.carrier})`}</dt><dd>{formatMoney(Number(o.shipping), cur)}</dd></div>
        <div className="flex justify-between font-display text-2xl"><dt>Total</dt><dd>{formatMoney(Number(o.total), cur)}</dd></div>
      </dl>

      {step === "pay" && (
        <div className="mt-10 border border-border bg-card p-6">
          <h2 className="text-2xl">Complete payment</h2>
          <p className="mt-2 text-sm text-muted-foreground">Online card payments are not available yet. Payment confirmation requires verification by our payment provider.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Button asChild variant="outline" className="h-12 border-gold"><a href={whatsappLink(`Hello! I'd like to pay for order ${o.token.slice(0, 8)} — total ${formatMoney(Number(o.total), cur)}.`)} target="_blank" rel="noreferrer">Get payment details</a></Button>
            <Button disabled className="h-12">Payment setup pending</Button>
          </div>
        </div>
      )}
      {step === "survey" && (
        <div className="mt-10 border border-border bg-card p-6 text-center">
          <h2 className="text-2xl">Thank you! One quick question</h2>
          <p className="mt-2 text-sm text-muted-foreground">Where did you hear about us?</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {SOURCES.map((s) => <Button variant="outline" key={s} disabled={busy} onClick={() => answer(s)}>{s}</Button>)}
          </div>
        </div>
      )}
      {step === "review" && (
        <div className="mt-10 border border-gold bg-card p-8 text-center">
          <h2 className="text-3xl text-primary">With love from the atelier</h2>
          <p className="mt-3 text-muted-foreground">Your support means the world. Thank you for choosing BEADWITHBLESSO.</p>
          {o.review_url && <Button asChild className="mt-6 h-12 px-8"><a href={o.review_url} target="_blank" rel="noreferrer">Leave a Google review</a></Button>}
        </div>
      )}
    </div>
  );
}
