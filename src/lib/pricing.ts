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

/** Picks the smallest weight bracket that fits; heavier parcels use the top bracket. */
export function shippingCost(
  rates: ShippingRate[],
  country: string,
  weightKg: number,
  currency: Currency,
): { carrier: string; amount: number; transit_days_min: number | null; transit_days_max: number | null } | null {
  const countryCode = country.toUpperCase();
  const countryRates = rates.filter((rate) => rate.destination_country?.toUpperCase() === countryCode);
  const fit = countryRates
    .filter((rate) => Number(rate.max_weight_kg) >= weightKg && fixedPrice(rate, currency, countryCode) !== null)
    .sort((a, b) => Number(a.max_weight_kg) - Number(b.max_weight_kg))[0];
  if (!fit) return null;
  return { carrier: fit.carrier, amount: priceIn(fit, currency, countryCode), transit_days_min: fit.transit_days_min ?? null, transit_days_max: fit.transit_days_max ?? null };
}

const COUNTRY_CODES = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");
const countryDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });
export const COUNTRIES: [string, string][] = COUNTRY_CODES.map((code) => [code, countryDisplayNames.of(code) || code]).sort((a, b) => a[1].localeCompare(b[1]));
