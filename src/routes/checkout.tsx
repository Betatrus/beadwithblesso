import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { useStore } from "@/lib/store";
import { formatMoney, fixedPrice } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/checkout")({ staticData: { sitemap: false }, head: () => pageHead("Guest Checkout", "Review your bag and guest delivery details.", true), component: Checkout });
function Checkout() { const { cart, currency, country } = useStore(); return <div className="mx-auto max-w-2xl px-6 py-16"><span className="eyebrow">Guest checkout</span><h1 className="mt-3 text-4xl text-primary">Your selected pieces</h1><ul className="mt-8 divide-y border-y">{cart.map((l) => <li className="flex justify-between gap-4 py-5" key={l.variant_id}><span>{l.name} · {l.color} × {l.qty}</span><span>{fixedPrice(l.prices, currency, country) === null ? "Price on request" : formatMoney((fixedPrice(l.prices, currency, country) ?? 0) * l.qty, currency)}</span></li>)}</ul><p className="mt-8 text-muted-foreground">Online card payments are not available yet. Your bag is saved while the atelier completes payment setup.</p><Button asChild className="mt-6"><Link to="/cart">View Cart & Delivery</Link></Button></div>; }
