import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/catalog.functions";
import { formatMoney, fixedPrice } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export function ProductCard({ product }: { product: Product }) {
  const { currency, country } = useStore();
  const [liked, setLiked] = useState(false);
  useEffect(() => { setLiked(JSON.parse(localStorage.getItem("bwb_wishlist") || "[]").includes(product.id)); }, [product.id]);
  const variants = product.variants.filter((v) => v.images.length);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (variants.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % variants.length), 3000);
    return () => clearInterval(t);
  }, [variants.length]);
  const active = variants[i % Math.max(1, variants.length)];
  const price = fixedPrice(product, currency, country);
  function wishlist() {
    const saved: string[] = JSON.parse(localStorage.getItem("bwb_wishlist") || "[]");
    localStorage.setItem("bwb_wishlist", JSON.stringify(liked ? saved.filter((id) => id !== product.id) : [...saved, product.id]));
    setLiked(!liked);
  }
  return (
    <article className="group min-w-0">
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-secondary">
        <Link to="/product/$slug" params={{ slug: product.slug }} aria-label={product.name} className="absolute inset-0">
        {variants.map((v, idx) => (
          <img key={v.id} src={v.images[0]} alt={`${product.name} in ${v.color_name}`} loading="lazy" width={800} height={1000}
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-1000 group-hover:scale-105 ${idx === i ? "opacity-100" : "opacity-0"}`} />
        ))}
        </Link>
        <Button size="icon" variant="ghost" title="Save to wishlist" aria-label={`Save ${product.name} to wishlist`} aria-pressed={liked} onClick={wishlist} className="absolute right-2 top-2 rounded-full bg-background/85 text-primary"><Heart className={liked ? "fill-primary" : ""} /></Button>
      </div>
      <div className="mt-3 text-center">
        <Link to="/product/$slug" params={{ slug: product.slug }}><h3 className="min-h-14 text-xl leading-6">{product.name}</h3></Link>
        <p className="min-h-5 text-xs text-muted-foreground">{active?.color_name || "Colour coming soon"}</p>
        <p className="mt-1 text-sm text-primary">{price === null ? "Price on request" : formatMoney(price, currency)}</p>
      </div>
    </article>
  );
}
