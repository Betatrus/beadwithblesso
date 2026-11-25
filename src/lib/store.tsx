import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { currencyForCountry, type Currency, CURRENCIES } from "./pricing";
import { detectCountry } from "./catalog.functions";

export type CartLine = {
  variant_id: string; product_slug: string; name: string; color: string; image: string | null;
  qty: number; weight_kg: number; fulfillment: string;
  prices: { price_ngn: number; price_gbp: number; price_eur: number; price_usd: number; fixed_prices?: unknown };
};

type Store = {
  currency: Currency; setCurrency: (c: Currency) => void;
  country: string; setCountry: (c: string) => void;
  cart: CartLine[]; add: (l: CartLine) => void; setQty: (id: string, q: number) => void; clear: () => void;
};

const Ctx = createContext<Store | null>(null);

function browserCountryGuess() {
  for (const locale of navigator.languages.length ? navigator.languages : [navigator.language]) {
    try { const region = new Intl.Locale(locale).region; if (region && /^[A-Z]{2}$/.test(region)) return region; } catch {}
  }
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  const timeZoneCountry: Record<string, string> = { "Africa/Lagos": "NG", "Africa/Accra": "GH", "Africa/Nairobi": "KE", "Africa/Johannesburg": "ZA", "Europe/London": "GB", "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US", "America/Toronto": "CA", "Australia/Sydney": "AU", "Pacific/Auckland": "NZ", "Asia/Kolkata": "IN", "Asia/Singapore": "SG", "Asia/Tokyo": "JP" };
  return timeZoneCountry[zone] || "US";
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>("USD");
  const [country, setCountryState] = useState("US");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const c = localStorage.getItem("bwb_cart");
      if (c) setCart(JSON.parse(c));
      const savedCur = localStorage.getItem("bwb_currency") as Currency | null;
      const savedCountry = localStorage.getItem("bwb_country");
      if (savedCountry) setCountryState(savedCountry);
      if (savedCur && CURRENCIES.includes(savedCur)) setCurrencyState(savedCur);
      if (!savedCur || !savedCountry) {
        detectCountry()
          .then(({ country: detected }) => {
            const cc = savedCountry || detected || browserCountryGuess();
            if (!savedCountry) { setCountryState(cc); localStorage.setItem("bwb_country", cc); }
            if (!savedCur) { const nextCurrency = currencyForCountry(cc); setCurrencyState(nextCurrency); localStorage.setItem("bwb_currency", nextCurrency); }
          })
          .catch(() => {
            if (!savedCountry) { const cc=browserCountryGuess(); setCountryState(cc); localStorage.setItem("bwb_country", cc); }
            if (!savedCur) { const cc=savedCountry||browserCountryGuess(); const nextCurrency=currencyForCountry(cc); setCurrencyState(nextCurrency); localStorage.setItem("bwb_currency", nextCurrency); }
          });
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem("bwb_cart", JSON.stringify(cart));
  }, [cart, ready]);

  const value: Store = {
    currency,
    setCurrency: (c) => { setCurrencyState(c); localStorage.setItem("bwb_currency", c); },
    country,
    setCountry: (c) => { setCountryState(c); setCurrencyState(currencyForCountry(c)); localStorage.setItem("bwb_country", c); localStorage.setItem("bwb_currency", currencyForCountry(c)); },
    cart,
    add: (l) => setCart((prev) => {
      const ex = prev.find((p) => p.variant_id === l.variant_id);
      if (ex) return prev.map((p) => (p.variant_id === l.variant_id ? { ...p, qty: Math.min(20, p.qty + l.qty) } : p));
      return [...prev, l];
    }),
    setQty: (id, q) => setCart((prev) => (q <= 0 ? prev.filter((p) => p.variant_id !== id) : prev.map((p) => (p.variant_id === id ? { ...p, qty: q } : p)))),
    clear: () => setCart([]),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside provider");
  return s;
}
