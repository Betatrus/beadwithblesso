import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";
import { adminOverview, manageOrder, saveVariant as saveVariantAction } from "@/lib/admin.functions";
import { supabase } from "@/integration-supabase/client";

export const Route = createFileRoute("/admin")({
  staticData: { sitemap: false },
  head: () => pageHead("Private Atelier Access", "Private BEADWITHBLESSO staff and administration access.", true),
  component: AdminPage,
});

type Overview = Awaited<ReturnType<typeof adminOverview>>;
type VariantDraft = { fulfillment_model: "inventory" | "production"; stock_quantity: number };

function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [drafts, setDrafts] = useState<Record<string, VariantDraft>>({});
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadOverview() {
    setBusy(true);
    setError("");
    try {
      setOverview(await adminOverview());
      setSignedIn(true);
    } catch {
      setOverview(null);
      setError("This account could not be verified for private atelier access.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError || !data.session) {
        setBusy(false);
        return;
      }
      setEmail(data.session.user.email || "");
      setSignedIn(true);
      void loadOverview();
    }).catch(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setPassword("");
    if (signInError) {
      setBusy(false);
      setError("Sign-in failed. Check your staff email and password.");
      return;
    }
    setSignedIn(true);
    await loadOverview();
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSignedIn(false);
    setOverview(null);
    setPassword("");
    setError("");
    setNotice("");
  }

  function updateDraft(variantId: string, patch: Partial<VariantDraft>, variant: { fulfillment_model: "inventory" | "production"; stock_quantity: number }) {
    setDrafts((current) => ({
      ...current,
      [variantId]: (() => { const next = { fulfillment_model: variant.stock_quantity <= 0 ? "production" as const : variant.fulfillment_model, stock_quantity: variant.stock_quantity, ...current[variantId], ...patch }; if (next.stock_quantity <= 0 && next.fulfillment_model === "inventory") next.fulfillment_model = "production"; return next; })(),
    }));
  }

  async function saveVariant(productId: string, variant: Overview["products"][number]["product_variants"][number]) {
    const draft = drafts[variant.id] ?? { fulfillment_model: variant.stock_quantity <= 0 ? "production" : variant.fulfillment_model, stock_quantity: variant.stock_quantity };
    if (draft.fulfillment_model === "inventory" && draft.stock_quantity < 1) {
      setError("Enter a positive stock quantity before switching a variant to Ready to Ship.");
      return;
    }
    setSaving(variant.id);
    setError("");
    setNotice("");
    try {
      await saveVariantAction({ data: {
        id: variant.id,
        product_id: productId,
        color_name: variant.color_name,
        color_hex: variant.color_hex,
        images: variant.images,
        fulfillment_model: draft.fulfillment_model,
        stock_quantity: draft.stock_quantity,
      } });
      setNotice(`${variant.color_name} inventory and fulfilment were saved.`);
      await loadOverview();
    } catch {
      setError("The variant could not be saved. Confirm your access and try again.");
    } finally {
      setSaving(null);
    }
  }

  async function updateOrder(id: string, action: "view" | "complete") {
    setSaving(id);
    setError("");
    setNotice("");
    try {
      await manageOrder({ data: { id, action } });
      setNotice(action === "view" ? "Order moved to processing." : "Order marked complete.");
      await loadOverview();
    } catch {
      setError("The order could not be updated. Refresh and try again.");
    } finally {
      setSaving(null);
    }
  }

  const shell = "mx-auto w-full max-w-7xl px-5 py-10 sm:px-8";
  if (busy && !overview) return <main className={shell}><p className="text-muted-foreground" role="status">Checking private atelier access…</p></main>;

  if (!signedIn || !overview) {
    return (
      <main className={`${shell} flex min-h-[70vh] items-center justify-center`}>
        <section className="w-full max-w-md border border-border bg-card p-7 shadow-sm sm:p-9" aria-labelledby="admin-title">
          <span className="eyebrow">Private access</span>
          <h1 id="admin-title" className="mt-3 text-4xl text-primary">Atelier sign in</h1>
          <p className="mt-3 text-sm text-muted-foreground">For authorized BEADWITHBLESSO administrators and staff.</p>
          {error && <p className="mt-5 rounded-sm border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
          {signedIn ? (
            <div className="mt-7 space-y-4">
              <p className="text-sm text-muted-foreground">Your account does not have access to the atelier dashboard.</p>
              <Button type="button" variant="outline" onClick={signOut}>Sign out</Button>
            </div>
          ) : (
            <form className="mt-7 space-y-5" onSubmit={signIn}>
              <label className="block space-y-2 text-sm font-medium">Staff email<Input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
              <label className="block space-y-2 text-sm font-medium">Password<Input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
              <Button className="w-full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
            </form>
          )}
        </section>
      </main>
    );
  }

  const pendingOrders = overview.orders.filter((order) => order.status === "pending").length;
  const processingOrders = overview.orders.filter((order) => order.status === "processing").length;
  const lowStock = overview.products.flatMap((product) => product.product_variants).filter((variant) => variant.fulfillment_model === "inventory" && variant.stock_quantity <= 3).length;

  return (
    <main className={shell}>
      <div className="flex flex-wrap items-start justify-between gap-5 border-b pb-7">
        <div><span className="eyebrow">Private atelier</span><h1 className="mt-2 text-4xl text-primary sm:text-5xl">Management</h1><p className="mt-2 text-sm text-muted-foreground">Signed in as {email}</p></div>
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
      {error && <p className="mt-5 rounded-sm border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="mt-5 rounded-sm border border-primary/30 bg-primary/5 p-3 text-sm text-primary" role="status">{notice}</p>}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Atelier summary">
        {[["Products", overview.products.length], ["Pending orders", pendingOrders], ["Processing", processingOrders], ["Low stock variants", lowStock]].map(([label, value]) => <div key={label} className="border border-border p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold text-primary">{value}</p></div>)}
      </section>

      <section className="mt-12" aria-labelledby="inventory-title">
        <h2 id="inventory-title" className="text-3xl text-primary">Products & fulfilment</h2>
        <p className="mt-2 text-sm text-muted-foreground">Manage stock and switch each colour variant between Ready to Ship and Made to Order.</p>
        <div className="mt-5 space-y-5">
          {overview.products.map((product) => <article key={product.id} className="border border-border p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3"><h3 className="text-xl font-semibold">{product.name}</h3><span className="text-xs uppercase tracking-wider text-muted-foreground">{product.is_active ? "Active" : "Hidden"}</span></div>
            {product.product_variants.length ? <div className="mt-4 divide-y">{product.product_variants.map((variant) => {
              const draft = drafts[variant.id] ?? { fulfillment_model: variant.stock_quantity <= 0 ? "production" : variant.fulfillment_model, stock_quantity: variant.stock_quantity };
              return <div key={variant.id} className="grid gap-3 py-4 md:grid-cols-[minmax(8rem,1fr)_10rem_9rem_auto] md:items-end">
                <div><p className="font-medium">{variant.color_name}</p><p className="text-xs text-muted-foreground">{variant.stock_quantity > 0 && variant.fulfillment_model === "inventory" ? "Ready to Ship" : "Made to Order"}</p></div>
                <label className="space-y-1 text-xs text-muted-foreground">Available stock<Input aria-label={`${variant.color_name} stock quantity`} type="number" min="0" value={draft.stock_quantity} onChange={(event) => updateDraft(variant.id, { stock_quantity: Number(event.target.value) }, variant)} /></label>
                <label className="space-y-1 text-xs text-muted-foreground">Fulfilment<select aria-label={`${variant.color_name} fulfilment mode`} className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground" value={draft.fulfillment_model} onChange={(event) => updateDraft(variant.id, { fulfillment_model: event.target.value as VariantDraft["fulfillment_model"] }, variant)}><option value="inventory">Ready to Ship</option><option value="production">Made to Order</option></select></label>
                <Button type="button" variant="outline" disabled={saving === variant.id} onClick={() => void saveVariant(product.id, variant)}>{saving === variant.id ? "Saving…" : "Save variant"}</Button>
              </div>;
            })}</div> : <p className="mt-4 text-sm text-muted-foreground">No colour variants.</p>}
          </article>)}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="orders-title">
        <h2 id="orders-title" className="text-3xl text-primary">Orders</h2>
        <div className="mt-5 space-y-3">{overview.orders.slice(0, 20).map((order) => <article key={order.id} className="flex flex-wrap items-center justify-between gap-4 border border-border p-4"><div><p className="font-medium">{order.customer_name || order.customer_email || "Guest order"}</p><p className="text-sm text-muted-foreground">{order.status} · {new Date(order.created_at).toLocaleDateString()}</p></div><div className="flex gap-2">{order.status === "pending" && <Button type="button" variant="outline" disabled={saving === order.id} onClick={() => void updateOrder(order.id, "view")}>Open & process</Button>}{order.status === "processing" && <Button type="button" variant="outline" disabled={saving === order.id} onClick={() => void updateOrder(order.id, "complete")}>Mark complete</Button>}</div></article>)}{overview.orders.length === 0 && <p className="border-y py-6 text-sm text-muted-foreground">No orders yet.</p>}</div>
      </section>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="leads-title"><h2 id="leads-title" className="text-2xl text-primary">Custom inquiries</h2><div className="mt-4 space-y-3">{overview.leads.slice(0, 10).map((lead) => <article key={lead.id} className="border-b pb-3"><p className="font-medium">{lead.name}</p><p className="text-sm text-muted-foreground">{lead.email} · {lead.status}</p></article>)}{overview.leads.length === 0 && <p className="text-sm text-muted-foreground">No inquiries yet.</p>}</div></section>
        <section aria-labelledby="articles-title"><h2 id="articles-title" className="text-2xl text-primary">Journal articles</h2><div className="mt-4 space-y-3">{overview.articles.slice(0, 10).map((article) => <article key={article.id} className="flex justify-between gap-3 border-b pb-3"><span className="font-medium">{article.title}</span><span className="text-sm text-muted-foreground">{article.published ? "Published" : "Draft"}</span></article>)}{overview.articles.length === 0 && <p className="text-sm text-muted-foreground">No articles yet.</p>}</div></section>
      </div>
      <p className="mt-12 border-t pt-5 text-xs text-muted-foreground">Private records are loaded and changed through authenticated server functions with staff role checks.</p>
    </main>
  );
}
