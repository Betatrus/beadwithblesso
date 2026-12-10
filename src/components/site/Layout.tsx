import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Menu, ShoppingBag, ChevronRight, ChevronLeft, ChevronDown, Search, Mail } from "lucide-react";
import { Icons, Logo } from "./Brand";
import { useStore } from "@/lib/store";
import { CURRENCIES, CURRENCY_SYMBOL, MARKETS, type Currency } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { SITE, whatsappLink } from "@/lib/site";

const NAV = [
  { to: "/shop", label: "Shop Beadedbags" },
  { to: "/bridal", label: "Bridal Bouquets / Bridesmaid" },
  { to: "/custom-quote", label: "Request a Custom Quote" },
] as const;

const SHOP_CATEGORIES = [
  { key: "beaded-accessories", label: "Beaded Accessories" },
  { key: "beaded-bags", label: "Beaded Bags" },
  { key: "beaded-bralet", label: "Beaded Bralet" },
] as const;

export function CurrencySwitcher() {
  const { currency, setCurrency } = useStore();
  return (
    <select
      aria-label="Currency"
      value={currency}
      onChange={(e) => setCurrency(e.target.value as Currency)}
      className="rounded-sm border border-border bg-transparent px-2 py-1 text-xs tracking-widest"
    >
      {CURRENCIES.map((c) => (
        <option key={c} value={c}>{CURRENCY_SYMBOL[c]} {c}</option>
      ))}
    </select>
  );
}

function Header() {
  const { cart } = useStore();
  const [open, setOpen] = useState(false);
  const [shopExpanded, setShopExpanded] = useState(false);
  const navigate = useNavigate();
  const { country, setCountry } = useStore();
  const [search, setSearch] = useState("");
  const count = cart.reduce((n, l) => n + l.qty, 0);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="bg-primary py-1.5 text-center text-[0.65rem] uppercase tracking-[0.3em] text-primary-foreground">
        Handmade bead by bead · Worldwide shipping
      </div>
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center px-4 py-4">
        <nav className="hidden">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="hover:text-gold" activeProps={{ className: "text-gold" }}>{n.label}</Link>
          ))}
        </nav>
        <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></Button>
        <Link to="/" aria-label="BEADWITHBLESSO home"><Logo /></Link>
        <div className="flex items-center justify-end gap-4">
          <div className="hidden sm:block"><CurrencySwitcher /></div>
          <Link to="/cart" className="relative" aria-label="Shopping bag">
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-gold text-[0.6rem] text-ink">{count}</span>
            )}
          </Link>
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-[78vw] max-w-sm flex-col overflow-y-auto border-gold/30 bg-archival p-7 text-primary-foreground sm:w-[50vw] sm:max-w-md [&>button]:rounded-full [&>button]:border [&>button]:border-gold/40 [&>button]:p-2">
          <SheetTitle className="text-left font-display text-4xl text-gold">BWB</SheetTitle><SheetDescription className="sr-only">Atelier navigation and concierge</SheetDescription>
          <form onSubmit={(e) => { e.preventDefault(); setOpen(false); navigate({ to: "/shop", search: { q: search } }); }} className="relative mt-5">
            <Input aria-label="Search Atelier" placeholder="Search Atelier" value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 rounded-full border-primary-foreground/25 bg-transparent pr-12 text-primary-foreground placeholder:text-primary-foreground/70" />
            <Button type="submit" size="icon" variant="ghost" aria-label="Search" className="absolute right-2 top-1.5"><Search /></Button>
          </form>
          <nav className="my-5 flex flex-col gap-1">
            <Link to="/" onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 border-b border-primary-foreground/15 px-3 py-4 text-xs uppercase tracking-[0.15em]">Home<ChevronRight className="h-4 w-4 shrink-0" /></Link>
            <div className="border-y border-primary-foreground/15">
              <div className="flex items-center justify-between px-4 py-3 text-primary-foreground">
                <Link to="/shop" onClick={() => setOpen(false)} className="flex-1 py-1 text-sm font-semibold uppercase tracking-[0.15em]">Shop</Link>
                <button type="button" aria-label={shopExpanded ? "Collapse shop categories" : "Expand shop categories"} aria-expanded={shopExpanded} onClick={() => setShopExpanded((expanded) => !expanded)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-primary/10">
                  <ChevronDown className={`h-5 w-5 transition-transform ${shopExpanded ? "rotate-180" : ""}`} />
                </button>
              </div>
              {shopExpanded && <div role="group" aria-label="Shop categories" className="border-t border-primary/15 bg-[#dfe7ff] px-3 text-primary">
                {SHOP_CATEGORIES.map((item) => <Link key={item.key} to="/shop" search={{ category: item.key }} onClick={() => setOpen(false)} className="flex min-h-16 items-center justify-between border-b border-primary/15 px-3 text-sm font-semibold uppercase tracking-[0.12em] last:border-b-0">{item.label}<ChevronRight className="h-5 w-5 shrink-0" /></Link>)}
              </div>}
            </div>
            {[
              { to: "/bridal", label: "Bridal Bouquets / Bridesmaid", featured: true },
              { to: "/custom-quote", label: "Request a Custom Quote" },
              { to: "/about", label: "About the Atelier" },
              { to: "/blog", label: "Blog & Case Studies" },
              { to: "/contact", label: "Contact & Support" },
            ].map((item) => <Link key={item.label} to={item.to} onClick={() => setOpen(false)} className={`flex items-center justify-between gap-3 px-3 py-4 text-xs uppercase tracking-[0.15em] ${item.featured ? "my-2 rounded-full border border-gold/60" : "border-b border-primary-foreground/15"}`}>{item.label}<ChevronRight className="h-4 w-4 shrink-0" /></Link>)}
          </nav>
          <div className="mt-auto space-y-3 border-t border-gold/30 pt-5 text-sm">
            <p className="eyebrow">Contact Us</p>
            <div className="flex gap-4">
              {[{ href: `mailto:${SITE.email}`, label: "Email", Icon: Mail }, { href: whatsappLink("Hello! I'd like to chat with the artisan."), label: "WhatsApp", Icon: Icons.whatsapp }, { href: SITE.socials.instagram, label: "Instagram", Icon: Icons.instagram }, { href: SITE.socials.facebook, label: "Facebook", Icon: Icons.facebook }].map(({ href, label, Icon }) => <a key={label} href={href} aria-label={label} title={label} target="_blank" rel="noreferrer" className="flex h-11 w-11 items-center justify-center rounded-full border border-gold/50 text-gold"><Icon /></a>)}
            </div>
            <Link className="block" to="/contact" onClick={() => setOpen(false)}>GUO & DHL delivery guide →</Link>
            <label className="block pt-3 text-xs" htmlFor="drawer-market">Country & Currency</label>
            <select id="drawer-market" value={MARKETS.some(([code]) => code === country) ? country : country.startsWith("EU") ? "EU" : "OTHER"} onChange={(e) => setCountry(e.target.value)} className="h-12 w-full rounded-full border border-gold/50 bg-archival px-4 text-primary-foreground">
              {MARKETS.map(([code, name, c]) => <option value={code} key={code}>{name} ({c} {CURRENCY_SYMBOL[c]})</option>)}
            </select>
          </div>
        </SheetContent>
      </Sheet>

    </header>
  );
}

const LABELS: Record<string, string> = { shop: "Shop Beadedbags", bridal: "Bridal Bouquets / Bridesmaid", "custom-quote": "Custom Quote", blog: "Blog", contact: "Contact", cart: "Bag", checkout: "Checkout", product: "Shop Beadedbags", invoice: "Invoice" };

function BackNav({ path }: { path: string }) {
  const router = useRouter();
  const parts = path.split("/").filter(Boolean) as [string, ...string[]];
  if (!parts.length) return null;
  const section = LABELS[parts[0]] ?? parts[0];
  const leaf = parts.length > 1 ? decodeURIComponent(parts[parts.length - 1] ?? "").replace(/-/g, " ") : null;
  return (
    <nav aria-label="Breadcrumb" className="mx-auto flex max-w-7xl items-center gap-3 px-6 pt-5 text-xs uppercase tracking-[0.15em] text-muted-foreground">
      <button type="button" onClick={() => router.history.length > 1 ? router.history.back() : router.navigate({ to: "/" })} className="flex items-center gap-1 text-primary"><ChevronLeft className="h-4 w-4" />Back</button>
      <span aria-hidden>·</span>
      <Link to="/" className="hover:text-primary">Home</Link>
      <ChevronRight className="h-3 w-3" />
      {parts[0] === "product" ? <Link to="/shop" className="hover:text-primary">Shop</Link> : <span className={leaf ? "" : "text-foreground"}>{section}</span>}
      {leaf && <><ChevronRight className="h-3 w-3" /><span className="truncate text-foreground">{leaf}</span></>}
    </nav>
  );
}

function Footer() {
  return (
    <footer className="bg-archival text-primary-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-3">
        <div><Logo className="[&>span:nth-child(2)]:text-gold [&>span:nth-child(3)]:text-primary-foreground" /><p className="mt-4 text-base text-primary-foreground">{SITE.tagline}. Handmade bead by bead, shipped worldwide.</p></div>
        <div className="space-y-3 text-base">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold">Contact Us</p>
          <a className="block text-primary-foreground hover:underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <a className="block text-primary-foreground hover:underline" href={whatsappLink("Hello! I'd like to chat with the artisan.")} target="_blank" rel="noreferrer">WhatsApp +{SITE.whatsapp}</a>
          <Link className="block text-primary-foreground hover:underline" to="/contact">Delivery & support</Link>
        </div>
        <div className="space-y-3 text-base">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-gold">Explore</p>
          <div className="flex flex-col gap-2 text-primary-foreground [&_a:hover]:underline"><Link to="/shop">Shop Beadedbags</Link><Link to="/bridal">Bridal and Bridesmaids Bouquet</Link><Link to="/custom-quote">Request a Custom Quote</Link><Link to="/about">About the Atelier</Link><Link to="/blog">Blog & Case Studies</Link></div>
          <div className="flex gap-3 pt-2">
            {[{ href: SITE.socials.instagram, label: "Instagram", Icon: Icons.instagram }, { href: SITE.socials.facebook, label: "Facebook", Icon: Icons.facebook }, { href: "https://tiktok.com/@beadwithblesso", label: "TikTok", Icon: Icons.tiktok }, { href: whatsappLink("Hello!"), label: "WhatsApp", Icon: Icons.whatsapp }].map(({ href, label, Icon }) => <a key={label} href={href} aria-label={label} target="_blank" rel="noreferrer" className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/50 text-gold"><Icon /></a>)}
          </div>
        </div>
      </div>
      <p className="border-t border-primary-foreground/15 py-5 text-center text-sm text-primary-foreground/90">© {new Date().getFullYear()} {SITE.name}. All rights reserved.</p>
    </footer>
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const home = path === "/";
  return (
    <div className="flex min-h-screen flex-col">
      {!path.startsWith("/admin") && <Header />}
      {!home && !path.startsWith("/admin") && <BackNav path={path} />}
      <main className="flex-1">{children}</main>
      {home && <Footer />}
    </div>
  );
}
