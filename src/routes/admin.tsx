import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";
import { adminOverview, assignStaff, exportAdminCsv, manageOrder, saveRate, saveVariant as saveVariantAction, setStaffPermission } from "@/lib/admin.functions";
import { neon } from "@/integration-neon/client";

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
  const [newPassword, setNewPassword] = useState("");
  const [teamUserId, setTeamUserId] = useState("");
  const [teamRole, setTeamRole] = useState<"support_staff" | "technical_officer">("support_staff");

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
    void neon.auth.getSession().then(({ data, error: sessionError }) => {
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
    const { error: signInError } = await neon.auth.signInWithPassword({ email: email.trim(), password });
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
    await neon.auth.signOut();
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
      const result = await manageOrder({ data: { id, action } });
      const actionMessage = action === "view" ? "Order accepted and moved to processing. A customer email has been queued." : "Order marked complete. A customer email has been queued.";
      setNotice(actionMessage);
      await loadOverview();
    } catch {
      setError("The order could not be updated. Refresh and try again.");
    } finally {
      setSaving(null);
    }
  }

  async function downloadCsv(kind: "customers" | "report") {
    setSaving("export-" + kind);
    try { const file = await exportAdminCsv({ data: { kind } }); const url = URL.createObjectURL(new Blob([file.csv], { type: "text/csv;charset=utf-8" })); const anchor = document.createElement("a"); anchor.href=url; anchor.download=file.filename; anchor.click(); URL.revokeObjectURL(url); }
    catch { setError("This file could not be exported. Check your staff access and try again."); } finally { setSaving(null); }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving("password"); setError(""); setNotice("");
    const {error:passwordError}=await neon.auth.updateUser({password:newPassword});
    if(passwordError){setError("Password could not be changed. Use at least 8 characters and try again.");}else{setNewPassword("");setNotice("Your password was updated.");}
    setSaving(null);
  }
  async function changeStaffRole(userId:string,role:"support_staff"|"technical_officer",grant:boolean){
    setSaving("team-"+userId+role);setError("");try{await assignStaff({data:{user_id:userId,role,grant}});setNotice("Team access was updated.");await loadOverview();}catch{setError("Team access could not be updated. Check the account ID and your Super Admin access.");}finally{setSaving(null);}
  }
  async function changeStaffExport(userId:string,grant:boolean){
    setSaving("export-"+userId);setError("");try{await setStaffPermission({data:{user_id:userId,permission:"export_data",grant}});setNotice("Export permission was updated.");await loadOverview();}catch{setError("Export access could not be updated.");}finally{setSaving(null);}
  }
  async function addShippingRate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const formElement=event.currentTarget;const form=new FormData(formElement);const get=(name:string)=>String(form.get(name)||"");setSaving("rate");setError("");
    try{const currency=get("currency");await saveRate({data:{carrier:get("carrier") as "GUO"|"DHL",zone:get("zone") as "nigeria"|"africa"|"international",destination_country:get("destination_country")||null,max_weight_kg:Number(get("max_weight_kg")),fixed_prices:{[currency]:Number(get("price"))},transit_days_min:Number(get("transit_days_min")),transit_days_max:Number(get("transit_days_max"))}});setNotice("Logistics price and weight bracket saved.");formElement.reset();await loadOverview();}catch{setError("The logistics rate could not be saved. Check the destination, weight, price and delivery days.");}finally{setSaving(null);}
  }

  const shell = "mx-auto w-full max-w-7xl px-5 py-10 sm:px-8";
  if (busy && !overview) return <main className={shell}><p className="text-muted-foreground" role="status">Checking private atelier accessâ€¦</p></main>;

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
              <Button className="w-full" type="submit" disabled={busy}>{busy ? "Signing inâ€¦" : "Sign in"}</Button>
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
        <div><span className="eyebrow">Private atelier · {overview.role.replaceAll("_", " ")}</span><h1 className="mt-2 text-4xl text-primary sm:text-5xl">Management</h1><p className="mt-2 text-sm text-muted-foreground">Signed in as {email}</p></div>
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
      {error && <p className="mt-5 rounded-sm border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="mt-5 rounded-sm border border-primary/30 bg-primary/5 p-3 text-sm text-primary" role="status">{notice}</p>}

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Atelier summary">
        {[["Products", overview.products.length], ["Pending orders", pendingOrders], ["Processing", processingOrders], ["Low stock variants", lowStock]].map(([label, value]) => <div key={label} className="border border-border p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold text-primary">{value}</p></div>)}
      </section>

      <nav className="mt-7 flex flex-wrap gap-6 border-b pb-4 text-sm" aria-label="Admin sections">{[["orders", "Orders"], ["customers", "Customers"], ["reports", "Reports"], ["marketing", "Marketing"], ["teams", "Teams"], ["settings", "Settings"], ["inventory-title", "Products"]].map(([id,label]) => <a key={id} href={"#"+id} className="hover:underline">{label}</a>)}</nav>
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
                <Button type="button" variant="outline" disabled={saving === variant.id} onClick={() => void saveVariant(product.id, variant)}>{saving === variant.id ? "Savingâ€¦" : "Save variant"}</Button>
              </div>;
            })}</div> : <p className="mt-4 text-sm text-muted-foreground">No colour variants.</p>}
          </article>)}
        </div>
      </section>

      <section id="orders" className="mt-12" aria-labelledby="orders-title">
        <h2 id="orders-title" className="text-3xl text-primary">Orders</h2>
        <div className="mt-5 space-y-3">{overview.orders.slice(0, 20).map((order) => <article key={order.id} className="flex flex-wrap items-center justify-between gap-4 border border-border p-4"><div><p className="font-medium">{order.customer_name || order.customer_email || "Guest order"}</p><p className="text-sm text-muted-foreground">{order.status} Â· {new Date(order.created_at).toLocaleDateString()}</p></div><div className="flex gap-2">{order.status === "pending" && <Button type="button" variant="outline" disabled={saving === order.id} onClick={() => void updateOrder(order.id, "view")}>Open & process</Button>}{order.status === "processing" && <Button type="button" variant="outline" disabled={saving === order.id} onClick={() => void updateOrder(order.id, "complete")}>Mark completed &amp; sent</Button>}</div></article>)}{overview.orders.length === 0 && <p className="border-y py-6 text-sm text-muted-foreground">No orders yet.</p>}</div>
      </section>

      {overview.canManageStaff && <section id="teams" className="mt-12" aria-labelledby="teams-title">
        <h2 id="teams-title" className="text-3xl text-primary">Teams</h2><p className="mt-1 text-sm text-muted-foreground">Grant or reduce a staff member’s role and optional data export access. Use the Neon Auth user ID.</p>
        <div className="mt-5 space-y-3">{overview.team.map((member)=><article key={member.user_id} className="flex flex-wrap items-center justify-between gap-4 border border-border p-4"><div><p className="font-medium">{member.user_id}</p><p className="text-sm capitalize text-muted-foreground">{member.roles.join(", ").replaceAll("_"," ")}{member.can_export?" · data export enabled":""}</p></div><div className="flex flex-wrap gap-2">{member.roles.includes("support_staff")?<Button variant="outline" disabled={saving!==null} onClick={()=>void changeStaffRole(member.user_id,"support_staff",false)}>Remove Support Staff</Button>:<Button variant="outline" disabled={saving!==null} onClick={()=>void changeStaffRole(member.user_id,"support_staff",true)}>Grant Support Staff</Button>}{member.roles.includes("technical_officer")?<Button variant="outline" disabled={saving!==null} onClick={()=>void changeStaffRole(member.user_id,"technical_officer",false)}>Remove Technical Officer</Button>:<Button variant="outline" disabled={saving!==null} onClick={()=>void changeStaffRole(member.user_id,"technical_officer",true)}>Grant Technical Officer</Button>}{member.roles.includes("support_staff")&&<Button variant="outline" disabled={saving!==null} onClick={()=>void changeStaffExport(member.user_id,!member.can_export)}>{member.can_export?"Revoke export":"Allow exports"}</Button>}</div></article>)}</div>
        <form className="mt-5 grid gap-3 border border-border p-4 sm:grid-cols-[1fr_14rem_auto]" onSubmit={event=>{event.preventDefault();if(teamUserId)void changeStaffRole(teamUserId,teamRole,true);}}><label className="text-sm">Neon Auth user ID<Input required value={teamUserId} onChange={event=>setTeamUserId(event.target.value)} /></label><label className="text-sm">Role<select className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3" value={teamRole} onChange={event=>setTeamRole(event.target.value as typeof teamRole)}><option value="support_staff">Support Staff</option><option value="technical_officer">Technical Officer</option></select></label><Button className="self-end" disabled={saving!==null}>Grant role</Button></form>
      </section>}
      <section id="settings" className="mt-12" aria-labelledby="settings-title"><h2 id="settings-title" className="text-3xl text-primary">Settings</h2>
        <form className="mt-5 max-w-xl space-y-3 border border-border p-5" onSubmit={changePassword}><h3 className="text-xl">Change your password</h3><label className="block text-sm">New password<Input type="password" minLength={8} autoComplete="new-password" required value={newPassword} onChange={event=>setNewPassword(event.target.value)} /></label><Button disabled={saving==="password"}>{saving==="password"?"Saving…":"Update password"}</Button></form>
        <div className="mt-10"><h3 className="text-2xl text-primary">Logistics rates</h3><p className="mt-1 text-sm text-muted-foreground">Enter the carrier price for a destination and maximum parcel weight. The shop selects the smallest matching weight bracket.</p><form className="mt-4 grid gap-3 border border-border p-5 sm:grid-cols-2 lg:grid-cols-4" onSubmit={addShippingRate}>
          <label className="text-sm">Carrier<select name="carrier" className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3"><option value="GUO">GUO</option><option value="DHL">DHL</option></select></label><label className="text-sm">Zone<select name="zone" className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3"><option value="nigeria">Nigeria</option><option value="africa">Africa</option><option value="international">International</option></select></label><label className="text-sm">Country override (optional)<Input name="destination_country" maxLength={2} placeholder="NG" /></label><label className="text-sm">Maximum weight (kg)<Input name="max_weight_kg" type="number" min="0.01" step="0.01" required /></label><label className="text-sm">Currency<select name="currency" className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3">{["NGN","GHS","KES","ZAR","GBP","EUR","CAD","AUD","NZD","MXN","PHP","USD"].map(code=><option key={code}>{code}</option>)}</select></label><label className="text-sm">Price<Input name="price" type="number" min="0.01" step="0.01" required /></label><label className="text-sm">Delivery min days<Input name="transit_days_min" type="number" min="1" defaultValue="3" required /></label><label className="text-sm">Delivery max days<Input name="transit_days_max" type="number" min="1" defaultValue="7" required /></label><Button className="sm:col-span-2 lg:col-span-4" disabled={saving==="rate"}>{saving==="rate"?"Saving…":"Save logistics rate"}</Button>
        </form><div className="mt-4 space-y-2">{overview.rates.map(rate=><div key={rate.id} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"><span>{rate.carrier} · {rate.zone}{rate.destination_country?" · "+rate.destination_country:" · all destinations in zone"} · up to {rate.max_weight_kg} kg</span><span>{Object.entries(rate.fixed_prices||{}).map(([currency,amount])=>currency+" "+amount).join(" · ")}</span></div>)}</div></div>
      </section>
      <section id="customers" className="mt-12" aria-labelledby="customers-title">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="customers-title" className="text-3xl text-primary">Customers</h2><p className="mt-1 text-sm text-muted-foreground">Customer contact and delivery details from their latest order.</p></div>{overview.canExport && <Button variant="outline" disabled={saving === "export-customers"} onClick={() => void downloadCsv("customers")}>Export customer CSV</Button>}</div>
        <div className="mt-5 overflow-x-auto border border-border"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b bg-muted/30"><tr>{["Name", "Email", "Phone", "Country", "Last order"].map((label) => <th key={label} className="p-3 font-medium">{label}</th>)}</tr></thead><tbody>{overview.customers.map((customer,index)=><tr key={customer.customer_email+index} className="border-b last:border-0"><td className="p-3">{[customer.customer_first_name,customer.customer_last_name].filter(Boolean).join(" ")||customer.customer_name}</td><td className="p-3">{customer.customer_email}</td><td className="p-3">{customer.customer_phone}</td><td className="p-3">{customer.destination_country}</td><td className="p-3">{new Date(customer.last_order_at).toLocaleDateString()}</td></tr>)}</tbody></table>{overview.customers.length===0&&<p className="p-4 text-sm text-muted-foreground">No customers yet.</p>}</div>
      </section>
      <section id="reports" className="mt-12" aria-labelledby="reports-title">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="reports-title" className="text-3xl text-primary">Reports</h2><p className="mt-1 text-sm text-muted-foreground">Operational order analytics for staff.</p></div>{overview.canExport&&<Button variant="outline" disabled={saving==="export-report"} onClick={()=>void downloadCsv("report")}>Export report CSV</Button>}</div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{overview.reportStatuses.map((entry)=><div key={entry.status} className="border border-border p-4"><p className="text-sm capitalize text-muted-foreground">{entry.status.replaceAll("_"," ")}</p><p className="mt-1 text-2xl font-semibold">{entry.count}</p></div>)}</div>
        {overview.canViewFinances?<div className="mt-5 border border-gold/50 p-5"><h3 className="text-xl text-primary">Financial overview</h3><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{overview.finance?.map((entry)=><div key={entry.currency}><p className="text-sm text-muted-foreground">{entry.currency} · {entry.order_count} orders</p><p className="mt-1 text-lg font-semibold">{Number(entry.gross_total).toLocaleString(undefined,{maximumFractionDigits:2})} gross</p></div>)}</div></div>:<p className="mt-4 text-sm text-muted-foreground">Revenue, transaction totals and financial exports are restricted to Super Admin and Technical Officer.</p>}
      </section>
      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="leads-title"><h2 id="leads-title" className="text-2xl text-primary">Custom inquiries</h2><div className="mt-4 space-y-3">{overview.leads.slice(0, 10).map((lead) => <article key={lead.id} className="border-b pb-3"><p className="font-medium">{lead.name}</p><p className="text-sm text-muted-foreground">{lead.email} Â· {lead.status}</p></article>)}{overview.leads.length === 0 && <p className="text-sm text-muted-foreground">No inquiries yet.</p>}</div></section>
        <section id="marketing" aria-labelledby="articles-title"><h2 id="articles-title" className="text-2xl text-primary">Marketing · Blog</h2><div className="mt-4 space-y-3">{overview.articles.slice(0, 10).map((article) => <article key={article.id} className="flex justify-between gap-3 border-b pb-3"><span className="font-medium">{article.title}</span><span className="text-sm text-muted-foreground">{article.published ? "Published" : "Draft"}</span></article>)}{overview.articles.length === 0 && <p className="text-sm text-muted-foreground">No articles yet.</p>}</div></section>
      </div>
      <p className="mt-12 border-t pt-5 text-xs text-muted-foreground">Private records are loaded and changed through authenticated server functions with staff role checks.</p>
    </main>
  );
}

