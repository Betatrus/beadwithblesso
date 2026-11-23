export function pageHead(title: string, description: string, privatePage = false) {
 const full = `${title} — BEADWITHBLESSO`;
 return { meta: [{ title: full }, { name: "description", content: description }, { property: "og:title", content: full }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, ...(privatePage ? [{ name: "robots", content: "noindex, nofollow, noarchive" }] : [])] };
}
