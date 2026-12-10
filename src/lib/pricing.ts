export type Currency = "NGN" | "GHS" | "KES" | "ZAR" | "GBP" | "EUR" | "CAD" | "AUD" | "NZD" | "MXN" | "PHP" | "USD";
export const CURRENCIES: Currency[] = ["NGN", "GHS", "KES", "ZAR", "GBP", "EUR", "CAD", "AUD", "NZD", "MXN", "PHP", "USD"];
export const CURRENCY_SYMBOL: Record<Currency, string> = { NGN: "₦", GHS: "GH₵", KES: "KSh", ZAR: "R", GBP: "£", EUR: "€", CAD: "CA$", AUD: "A$", NZD: "NZ$", MXN: "Mex$", PHP: "₱", USD: "$" };

const EURO_COUNTRIES = new Set([
  "AT","BE","CY","DE","EE","ES","FI","FR","GR","HR","IE","IT","LT","LU","LV","MT","NL","PT","SI","SK",
  "BG","CZ","DK","HU","PL","RO","SE","IS","NO","CH","LI","MC","SM","VA","AD","ME","AL","RS","MK","BA",
]);

export const AFRICAN_COUNTRIES = new Set([
  "DZ","AO","BJ","BW","BF","BI","CV","CM","CF","TD","KM","CG","CD","CI","DJ","EG","GQ","ER","SZ","ET",
  "GA","GM","GH","GN","GW","KE","LS","LR","LY","MG","MW","ML","MR","MU","MA","MZ","NA","NE","NG","RW",
  "ST","SN","SC","SL","SO","ZA","SS","SD","TZ","TG","TN","UG","ZM","ZW",
]);

/** Nigeria -> NGN, UK -> GBP, Europe -> EUR, everywhere else -> USD */
export function currencyForCountry(country?: string | null): Currency {
  const c = (country || "").toUpperCase();
  if (c === "NG") return "NGN";
  if (c === "GB" || c === "UK") return "GBP";
  const mapped: Record<string, Currency> = { GH: "GHS", KE: "KES", ZA: "ZAR", CA: "CAD", AU: "AUD", NZ: "NZD", MX: "MXN", PH: "PHP" };
  if (mapped[c]) return mapped[c];
  if (c === "EU" || EURO_COUNTRIES.has(c)) return "EUR";
  return "USD";
}

export const MARKETS = [
  ["NG", "🇳🇬 Nigeria", "NGN"], ["GH", "🇬🇭 Ghana", "GHS"], ["KE", "🇰🇪 Kenya", "KES"], ["ZA", "🇿🇦 South Africa", "ZAR"],
  ["GB", "🇬🇧 United Kingdom", "GBP"], ["EU", "🇪🇺 Eurozone", "EUR"], ["CA", "🇨🇦 Canada", "CAD"], ["AU", "🇦🇺 Australia", "AUD"],
  ["NZ", "🇳🇿 New Zealand", "NZD"], ["MX", "🇲🇽 Mexico", "MXN"], ["PH", "🇵🇭 Philippines", "PHP"], ["US", "🇺🇸 United States", "USD"], ["OTHER", "🌐 Other Countries", "USD"],
] as const;
export type PriceFields = { price_ngn: number; price_gbp: number; price_eur: number; price_usd: number; fixed_prices?: unknown };
export function marketKey(currency: Currency, country = "US") { return currency === "USD" && country !== "US" ? "GLOBAL_USD" : currency; }
export function fixedPrice(p: PriceFields, currency: Currency, country = "US"): number | null {
  const key = marketKey(currency, country);
  const prices = p.fixed_prices && typeof p.fixed_prices === "object" ? p.fixed_prices as Record<string, unknown> : {};
  const countryPrice = prices[country.toUpperCase()];
  if (currency === currencyForCountry(country) && typeof countryPrice === "number" && Number.isFinite(countryPrice) && countryPrice > 0) return countryPrice;
  const stored = prices[key];
  if (typeof stored === "number" && Number.isFinite(stored) && stored > 0) return stored;
  if (["NGN", "GBP", "EUR", "USD"].includes(key)) {
    const amount = Number(p[`price_${key.toLowerCase()}` as keyof PriceFields]);
    if (Number.isFinite(amount) && amount > 0) return amount;
  }
  return null;
}
export function priceIn(p: PriceFields, currency: Currency, country = "US"): number { return fixedPrice(p, currency, country) ?? 0; }
export function madeToOrder(product: { fulfillment: string }, variant?: { fulfillment_model?: string; stock_quantity?: number; in_stock?: boolean }) {
  return product.fulfillment === "made_to_order" || variant?.fulfillment_model === "production" || Number(variant?.stock_quantity ?? 0) <= 0;
}

export function formatMoney(amount: number, currency: Currency): string {
  const digits = currency === "NGN" ? 0 : 2;
  return `${CURRENCY_SYMBOL[currency]}${Number(amount).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export type Zone = "nigeria" | "africa" | "international";

/** Classifies a destination region for logistics records; partner is set per country. */
export function shippingZone(country: string): { zone: Zone } {
  const c = country.toUpperCase();
  if (c === "NG") return { zone: "nigeria" };
  if (AFRICAN_COUNTRIES.has(c)) return { zone: "africa" };
  return { zone: "international" };
}

export type ShippingRate = PriceFields & { carrier: string; zone: string; max_weight_kg: number; destination_country?: string | null; transit_days_min?: number | null; transit_days_max?: number | null };

/** Returns the best applicable bracket for each shipping partner at a destination. */
export function shippingOptions(rates: ShippingRate[], country: string, weightKg: number, currency: Currency): { carrier:string; amount:number; max_weight_kg:number; transit_days_min:number|null; transit_days_max:number|null }[] {
  const code=country.toUpperCase();
  const matching=rates.filter(rate=>rate.destination_country?.toUpperCase()===code&&fixedPrice(rate,currency,code)!==null);
  const carriers=[...new Set(matching.map(rate=>rate.carrier))];
  return carriers.flatMap(carrier=>{
    const choices=matching.filter(rate=>rate.carrier===carrier).sort((a,b)=>Number(a.max_weight_kg)-Number(b.max_weight_kg));
    const selected=choices.find(rate=>Number(rate.max_weight_kg)>=weightKg)||choices.at(-1);
    return selected?[{carrier,amount:priceIn(selected,currency,code),max_weight_kg:Number(selected.max_weight_kg),transit_days_min:selected.transit_days_min??null,transit_days_max:selected.transit_days_max??null}]:[];
  }).sort((a,b)=>a.amount-b.amount||(a.transit_days_max??999)-(b.transit_days_max??999));
}

/** Uses the lowest available partner quote as the default estimate. */
export function shippingCost(rates: ShippingRate[], country: string, weightKg: number, currency: Currency): { carrier:string; amount:number; transit_days_min:number|null; transit_days_max:number|null }|null {
  const option=shippingOptions(rates,country,weightKg,currency)[0];
  if(!option)return null;
  const {carrier,amount,transit_days_min,transit_days_max}=option;
  return {carrier,amount,transit_days_min,transit_days_max};
}
const COUNTRY_CODES = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");
const countryDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });
export const COUNTRIES: [string, string][] = COUNTRY_CODES.map((code): [string, string] => [code, countryDisplayNames.of(code) || code]).sort((a, b) => (a[1] || "").localeCompare(b[1] || ""));
