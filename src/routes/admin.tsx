import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Bell, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ProductEditor } from "@/components/admin/ProductEditor";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/seo";
import { adminOverview, assignStaff, createStaffAccount as createStaffAuthAccount, exportAdminCsv, importShippingRates, manageOrder, saveRate, saveVariant as saveVariantAction, setStaffPermission } from "@/lib/admin.functions";
import { neon } from "@/integration-neon/client";
import { COUNTRIES, currencyForCountry, shippingZone } from "@/lib/pricing";
import { parseShippingCsv, SHIPPING_CSV_TEMPLATE, type ShippingCsvRow } from "@/lib/shipping-csv";

export const Route = createFileRoute("/admin")({
  staticData: { sitemap: false },
  head: () => pageHead("Beadwithblesso Management", "Secure BEADWITHBLESSO staff and administration access.", true),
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
  const [oldPassword,setOldPassword]=useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [teamUserId, setTeamUserId] = useState("");
  const [teamRole, setTeamRole] = useState<"support_staff" | "technical_officer">("support_staff");
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffAccountRole, setStaffAccountRole] = useState<"support_staff" | "technical_officer">("support_staff");
  const [rateCarrier, setRateCarrier] = useState<"GUO" | "DHL">("GUO");
  const [rateCsvPreview, setRateCsvPreview] = useState<ShippingCsvRow[]>([]);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [activePage, setActivePage] = useState<"dashboard" | "products" | "orders" | "customers" | "reports" | "marketing" | "teams" | "settings">("dashboard");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [metricsPeriod, setMetricsPeriod] = useState<"today" | "7days" | "month">("7days");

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
      const actionMessage = action === "view" ? "Order accepted and moved to processing. The customer update has been queued." : "Order marked completed. The customer update has been queued.";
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
    if (newPassword !== confirmPassword) { setError("There is a mismatch between the new password and the confirmation. Please check both entries."); setSaving(null); return; }
    const { data: session } = await neon.auth.getSession();
    const accountEmail = session.session?.user.email;
    if (!accountEmail) { setError("Your session could not be verified. Sign in again before changing your password."); setSaving(null); return; }
    const { error: oldError } = await neon.auth.signInWithPassword({ email: accountEmail, password: oldPassword });
    if (oldError) { setError("The current password is incorrect. Check it and try again."); setSaving(null); return; }
    const { error: passwordError } = await neon.auth.updateUser({ password: newPassword });
    if (passwordError) setError("Password could not be changed. Use at least 8 characters and try again.");
    else { setOldPassword(""); setNewPassword(""); setConfirmPassword(""); setNotice("Your password was updated."); }
    setSaving(null);
  }
  async function changeStaffRole(userId:string,role:"support_staff"|"technical_officer",grant:boolean){
    setSaving("team-"+userId+role);setError("");try{await assignStaff({data:{user_id:userId,role,grant}});setNotice("Team access was updated.");await loadOverview();}catch{setError("Team access could not be updated. Check the account ID and your Super Admin access.");}finally{setSaving(null);}
  }
  async function createStaffAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving("create-staff"); setError(""); setNotice("");
    try {
      const account = await createStaffAuthAccount({ data: { name: staffName, email: staffEmail, password: staffPassword, role: staffAccountRole } });
      setNotice(`Created ${account.email} as ${account.role === "technical_officer" ? "Technical Staff" : "Support Staff"}. The initial password is set; share it with the staff member securely.`);
      setStaffName(""); setStaffEmail(""); setStaffPassword("");
      await loadOverview();
    } catch { setError("Staff account could not be created. Confirm the email is new and Neon Auth allows account sign-up."); }
    finally { setSaving(null); }
  }

  async function changeStaffExport(userId:string,grant:boolean){
    setSaving("export-"+userId);setError("");try{await setStaffPermission({data:{user_id:userId,permission:"export_data",grant}});setNotice("Export permission was updated.");await loadOverview();}catch{setError("Export access could not be updated.");}finally{setSaving(null);}
  }
  function previewShippingCsv(file?: File) {
    setError(""); setNotice(""); setRateCsvPreview([]);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") { setError("Choose a .csv file exported by GUO or DHL."); return; }
    void file.text().then(text => setRateCsvPreview(parseShippingCsv(text, rateCarrier))).catch(() => setError("The CSV could not be read. Save it as a standard .csv file and try again."));
  }
  async function saveImportedRates() {
    if (!rateCsvPreview.length || rateCsvPreview.some(row => !row.rate)) return;
    setSaving("rate-import"); setError(""); setNotice("");
    try { const result = await importShippingRates({ data: { rates: rateCsvPreview.flatMap(row => row.rate ? [row.rate] : []) } }); setNotice(result.imported + " shipping rates imported successfully."); setRateCsvPreview([]); await loadOverview(); }
    catch { setError("Rates could not be imported. Check your access and file contents, then try again."); }
    finally { setSaving(null); }
  }
  function downloadShippingTemplate() { const url=URL.createObjectURL(new Blob([SHIPPING_CSV_TEMPLATE],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="beadwithblesso-shipping-rates-template.csv";a.click();URL.revokeObjectURL(url); }
  async function addShippingRate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const formElement=event.currentTarget;const form=new FormData(formElement);const get=(name:string)=>String(form.get(name)||"");setSaving("rate");setError("");
    try{const destination=get("destination_country");const currency=currencyForCountry(destination);const zone=shippingZone(destination).zone;await saveRate({data:{carrier:get("carrier") as "GUO"|"DHL",zone,destination_country:destination,max_weight_kg:Number(get("max_weight_kg")),fixed_prices:{[currency]:Number(get("price"))},transit_days_min:Number(get("transit_days_min")),transit_days_max:Number(get("transit_days_max"))}});setNotice("Logistics price and weight bracket saved.");formElement.reset();await loadOverview();}catch{setError("The logistics rate could not be saved. Check the destination, weight, price and delivery days.");}finally{setSaving(null);}
  }

  const shell = "mx-auto w-full max-w-7xl px-3 py-6 sm:px-6 sm:py-10 lg:px-8";
  if (busy && !overview) return <main className={shell}><p className="text-muted-foreground" role="status">Checking private atelier access…</p></main>;

  if (!signedIn || !overview) {
    return (
      <main className={`${shell} flex min-h-[70vh] items-center justify-center`}>
        <section className="w-full max-w-md border border-border bg-card p-7 shadow-sm sm:p-9" aria-labelledby="admin-title">
          <span className="eyebrow">Private access</span>
          <h1 id="admin-title" className="mt-3 text-3xl text-primary sm:text-4xl">Beadwithblesso Management</h1>
          <p className="mt-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">Secure staff access</p>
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

  const now = new Date();
  const metricsOrders = overview.orders.filter((order) => {
    const created = new Date(order.created_at);
    if (Number.isNaN(created.getTime())) return false;
    if (metricsPeriod === "today") return created.toDateString() === now.toDateString();
    if (metricsPeriod === "7days") return created >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
  });
  const pendingOrders = metricsOrders.filter((order) => order.status === "pending").length;
  const processingOrders = metricsOrders.filter((order) => order.status === "processing").length;
  const completedOrders = metricsOrders.filter((order) => order.status === "completed").length;
  const unitsSold = metricsOrders.reduce((sum, order) => {
    const items = Array.isArray(order.items) ? order.items as Array<Record<string, unknown>> : [];
    return sum + items.reduce((itemSum, item) => {
      const quantity = Number(item.quantity ?? item.qty ?? 1);
      return itemSum + (Number.isFinite(quantity) && quantity > 0 ? quantity : 0);
    }, 0);
  }, 0);
  const revenueByCurrency = metricsOrders.filter((order) => ["processing", "completed"].includes(order.status) && order.total != null && Number.isFinite(Number(order.total)))
    .reduce((totals, order) => {
      const currency = String(order.currency || "USD");
      totals[currency] = (totals[currency] || 0) + Number(order.total || 0);
      return totals;
    }, {} as Record<string, number>);
  const revenueText = Object.entries(revenueByCurrency).map(([currency, amount]) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount)
  ).join(" · ") || "—";
  const lowStock = overview.products.flatMap((product) => product.product_variants).filter((variant) => variant.fulfillment_model === "inventory" && variant.stock_quantity <= 3).length;
  const allPendingOrders = overview.orders.filter((order) => order.status === "pending").length;

  return (
    <main id="admin-dashboard" className={shell}>
      <div className="relative flex flex-wrap items-start justify-between gap-4 border-b pb-6 sm:gap-5 sm:pb-7">
        <div className="flex min-w-0 items-center gap-3 pr-24 sm:pr-0">
          <Button type="button" variant="outline" size="icon" aria-label="Open administration menu" onClick={() => setAdminMenuOpen(true)}><Menu className="h-5 w-5" /></Button>
          <div><span className="eyebrow">Private atelier · {overview.role === "technical_officer" ? "Technical Staff" : overview.role === "super_admin" ? "Super Admin" : "Support Staff"}</span><h1 className="mt-2 text-3xl text-primary sm:text-5xl">{({dashboard:"Dashboard",products:"Products & Inventory",orders:"Orders",customers:"Customers",reports:"Analytics & Reports",marketing:"Marketing & Blog",teams:"Staff & Roles",settings:"Settings"})[activePage]}</h1><p className="mt-2 text-sm text-muted-foreground">Signed in as {email}</p></div>
        </div>
        <div className="absolute right-0 top-0 flex items-center gap-2 sm:static"> <div className="relative"><Button type="button" variant="outline" size="icon" aria-label={`Notifications: ${allPendingOrders} pending orders and ${lowStock} low-stock variants`} onClick={() => setNotificationsOpen((open) => !open)}><span className="relative"><Bell className="h-5 w-5" />{allPendingOrders + lowStock > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] text-white">{Math.min(allPendingOrders + lowStock,99)}</span>}</span></Button>{notificationsOpen && <div className="absolute right-0 z-50 mt-2 w-[min(20rem,85vw)] rounded-lg border border-border bg-card p-4 shadow-xl"><div className="flex items-center justify-between"><h2 className="font-semibold text-primary">Notifications</h2><button type="button" className="text-xs text-muted-foreground underline" onClick={() => setNotificationsOpen(false)}>Close</button></div><div className="mt-3 space-y-3 text-sm">{allPendingOrders > 0 ? <button type="button" className="block w-full text-left" onClick={() => {setActivePage("orders");setNotificationsOpen(false);}}><span className="font-medium">{allPendingOrders} pending orders</span><span className="block text-muted-foreground">Orders awaiting review and processing.</span></button> : <p className="text-muted-foreground">No pending orders.</p>}{lowStock > 0 ? <button type="button" className="block w-full text-left" onClick={() => {setActivePage("products");setNotificationsOpen(false);}}><span className="font-medium">{lowStock} low-stock variants</span><span className="block text-muted-foreground">Review inventory levels.</span></button> : <p className="text-muted-foreground">No low-stock alerts.</p>}</div></div>}</div><Button variant="outline" onClick={signOut}>Sign out</Button></div>
      </div>
      <Sheet open={adminMenuOpen} onOpenChange={setAdminMenuOpen}>
        <SheetContent side="left" className="w-[82vw] max-w-sm overflow-y-auto bg-background p-6">
          <SheetTitle className="text-2xl text-primary">Beadwithblesso Management</SheetTitle>
          <SheetDescription>Navigate the private administration workspace.</SheetDescription>
          <nav className="mt-7 flex flex-col" aria-label="Administration menu">
            {[
              ["dashboard", "Dashboard"], ["products", "Products & Inventory"],
              ["orders", "Orders"], ["customers", "Customers"], ["reports", "Analytics & Reports"],
              ["marketing", "Marketing & Blog"], ...(overview.canManageStaff ? [["teams", "Staff & Roles"]] : []),
              ["settings", "Settings"]
            ].map(([id, label]) => <button key={id} type="button" aria-current={activePage === id ? "page" : undefined} onClick={() => { setActivePage(id as typeof activePage); setAdminMenuOpen(false); setNotificationsOpen(false); window.scrollTo({top:0,behavior:"smooth"}); }} className={`border-b border-border px-2 py-4 text-left text-sm font-medium transition-colors hover:text-primary ${activePage === id ? "bg-muted text-primary" : "text-foreground"}`}>{label}</button>)}
          </nav>
        </SheetContent>
      </Sheet>
      {error && <p className="mt-5 rounded-sm border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="mt-5 rounded-sm border border-primary/30 bg-primary/5 p-3 text-sm text-primary" role="status">{notice}</p>}

      {activePage === "dashboard" && <section className="mt-8" aria-label="Business performance metrics">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-2xl text-primary">Performance overview</h2><p className="mt-1 text-sm text-muted-foreground">Track sales and order activity for the selected period.</p></div>
          <label className="flex items-center gap-2 text-sm font-medium">Period
            <select aria-label="Metrics date range" value={metricsPeriod} onChange={(event) => setMetricsPeriod(event.target.value as "today" | "7days" | "month")} className="h-10 rounded-md border border-input bg-background px-3">
              <option value="today">Today</option><option value="7days">Past 7 days</option><option value="month">This month</option>
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Revenue", overview.canViewFinances ? revenueText : "Restricted"],
            ["Units sold", overview.canViewFinances ? unitsSold.toLocaleString() : "Restricted"],
            ["Pending orders", pendingOrders.toLocaleString()],
            ["Completed orders", completedOrders.toLocaleString()]
          ].map(([label, value]) => <article key={label} className="rounded-lg border border-border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-3 text-2xl font-semibold text-primary sm:text-3xl">{value}</p><p className="mt-2 text-xs text-muted-foreground">{metricsPeriod === "today" ? "Today" : metricsPeriod === "7days" ? "Past 7 days" : "This month"}</p></article>)}
        </div>
      </section>}


      {activePage === "products" && <ProductEditor products={overview.products} enabledCountries={[...new Set(overview.rates.map(rate => rate.destination_country).filter((code): code is string => !!code))]} onSaved={loadOverview} />}
      {activePage === "orders" && <section id="orders" className="mt-8" aria-labelledby="orders-title">
        <h2 id="orders-title" className="text-2xl text-primary sm:text-3xl">Orders</h2>
        <div className="mt-5 space-y-3 md:hidden">{overview.orders.slice(0,20).map(order=><article key={order.id} className="space-y-3 rounded-lg border border-border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{order.customer_name||order.customer_email||"Guest order"}</p><p className="mt-1 text-sm capitalize text-muted-foreground">{order.status} · {new Date(order.created_at).toLocaleDateString()}</p></div><span className="shrink-0 font-mono text-xs text-muted-foreground"># {order.id.slice(0,8)}</span></div>{order.status==="pending"&&<Button className="w-full" type="button" variant="outline" disabled={saving===order.id} onClick={()=>void updateOrder(order.id,"view")}>Open & process</Button>}{order.status==="processing"&&<Button className="w-full" type="button" variant="outline" disabled={saving===order.id} onClick={()=>void updateOrder(order.id,"complete")}>Mark completed</Button>}</article>)}</div>
        <div className="mt-5 hidden overflow-x-auto rounded-lg border border-border md:block"><table className="w-full min-w-[700px] text-left text-sm"><thead className="border-b bg-muted/30"><tr>{["Order","Customer","Status","Date","Action"].map(label=><th key={label} className="p-3 font-medium">{label}</th>)}</tr></thead><tbody>{overview.orders.slice(0,20).map(order=><tr key={order.id} className="border-b last:border-0"><td className="p-3 font-mono"># {order.id.slice(0,8)}</td><td className="p-3">{order.customer_name||order.customer_email||"Guest order"}</td><td className="p-3 capitalize">{order.status}</td><td className="p-3">{new Date(order.created_at).toLocaleDateString()}</td><td className="p-3">{order.status==="pending"?<Button size="sm" variant="outline" disabled={saving===order.id} onClick={()=>void updateOrder(order.id,"view")}>Open & process</Button>:order.status==="processing"?<Button size="sm" variant="outline" disabled={saving===order.id} onClick={()=>void updateOrder(order.id,"complete")}>Mark completed</Button>:<span className="text-muted-foreground">—</span>}</td></tr>)}</tbody></table></div>
        {overview.orders.length===0&&<p className="mt-5 border-y py-6 text-sm text-muted-foreground">No orders yet.</p>}
      </section>}

      {activePage === "teams" && overview.canManageStaff && <section id="teams" className="mt-12" aria-labelledby="teams-title">
        <h2 id="teams-title" className="text-3xl text-primary">Teams</h2>
        <p className="mt-1 text-sm text-muted-foreground">{overview.canAssignRoles ? "Manage team roles and optional data export access. Use the Neon Auth user ID for existing accounts." : "Manage support staff export access. Role grants and removals are restricted to the Super Admin."}</p>
        <div className="mt-5 space-y-3">
          {overview.team.map((member) => <article key={member.user_id} className="flex flex-wrap items-center justify-between gap-4 border border-border p-4">
            <div><p className="font-medium">{member.user_id}</p><p className="text-sm text-muted-foreground">{member.roles.map((role) => role === "technical_officer" ? "Technical Staff" : role === "super_admin" ? "Super Admin" : "Support Staff").join(", ")}{member.can_export ? " · data export enabled" : ""}</p></div>
            <div className="flex flex-wrap gap-2">
              {overview.canAssignRoles && <>
                {member.roles.includes("support_staff") ? <Button variant="outline" disabled={saving !== null} onClick={() => void changeStaffRole(member.user_id, "support_staff", false)}>Remove Support Staff</Button> : <Button variant="outline" disabled={saving !== null} onClick={() => void changeStaffRole(member.user_id, "support_staff", true)}>Grant Support Staff</Button>}
                {member.roles.includes("technical_officer") ? <Button variant="outline" disabled={saving !== null} onClick={() => void changeStaffRole(member.user_id, "technical_officer", false)}>Remove Technical Staff</Button> : <Button variant="outline" disabled={saving !== null} onClick={() => void changeStaffRole(member.user_id, "technical_officer", true)}>Grant Technical Staff</Button>}
              </>}
              {member.roles.includes("support_staff") && <Button variant="outline" disabled={saving !== null} onClick={() => void changeStaffExport(member.user_id, !member.can_export)}>{member.can_export ? "Revoke export" : "Allow exports"}</Button>}
            </div>
          </article>)}
        </div>
        {overview.canAssignRoles && <>
          <form className="mt-5 grid gap-3 border border-border p-4 sm:grid-cols-[1fr_14rem_auto]" onSubmit={(event) => { event.preventDefault(); if (teamUserId) void changeStaffRole(teamUserId, teamRole, true); }}>
            <label className="text-sm">Existing Neon Auth user ID<Input required value={teamUserId} onChange={(event) => setTeamUserId(event.target.value)} /></label>
            <label className="text-sm">Role<select className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3" value={teamRole} onChange={(event) => setTeamRole(event.target.value as typeof teamRole)}><option value="support_staff">Support Staff</option><option value="technical_officer">Technical Staff</option></select></label>
            <Button className="self-end" disabled={saving !== null}>Grant role</Button>
          </form>
          <form className="mt-5 grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={createStaffAccount}>
            <div className="sm:col-span-2 lg:col-span-4"><h3 className="text-xl text-primary">Create staff account</h3><p className="mt-1 text-sm text-muted-foreground">Set a work email and initial password. Staff can change their password after signing in.</p></div>
            <label className="text-sm">Staff name<Input required maxLength={200} autoComplete="name" value={staffName} onChange={(event) => setStaffName(event.target.value)} /></label>
            <label className="text-sm">Work email<Input type="email" required maxLength={255} autoComplete="email" value={staffEmail} onChange={(event) => setStaffEmail(event.target.value)} /></label>
            <label className="text-sm">Initial password<Input type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={staffPassword} onChange={(event) => setStaffPassword(event.target.value)} /></label>
            <label className="text-sm">Role<select className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3" value={staffAccountRole} onChange={(event) => setStaffAccountRole(event.target.value as typeof staffAccountRole)}><option value="support_staff">Support Staff</option><option value="technical_officer">Technical Staff</option></select></label>
            <Button className="sm:col-span-2 lg:col-span-4" disabled={saving !== null}>{saving === "create-staff" ? "Creating account…" : "Create staff account"}</Button>
          </form>
        </>}
      </section>}
      {activePage === "settings" && <section id="settings" className="mt-8" aria-labelledby="settings-title"><h2 id="settings-title" className="text-3xl text-primary">Settings</h2>
        <form className="mt-5 max-w-xl space-y-3 border border-border p-5" onSubmit={changePassword}><h3 className="text-xl">Change your password</h3><p className="text-sm text-muted-foreground">Available to all admin roles.</p><label className="block text-sm">Current password<Input type="password" autoComplete="current-password" required value={oldPassword} onChange={event=>setOldPassword(event.target.value)} /></label><label className="block text-sm">New password<Input type="password" minLength={8} autoComplete="new-password" required value={newPassword} onChange={event=>setNewPassword(event.target.value)} /></label><label className="block text-sm">Confirm new password<Input type="password" minLength={8} autoComplete="new-password" required value={confirmPassword} onChange={event=>setConfirmPassword(event.target.value)} /></label><Button disabled={saving==="password"}>{saving==="password"?"Saving…":"Update password"}</Button></form>
        <div className="mt-10"><h3 className="text-2xl text-primary">Logistics rates</h3><p className="mt-1 text-sm text-muted-foreground">Enter rates manually, or import a partner CSV. Each row is one destination and weight bracket; a range such as 1-1.5 kg is saved as a 1.5 kg maximum.</p><div className="mt-4 rounded-lg border border-border bg-card p-4 sm:p-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h4 className="font-medium">Upload a rates CSV</h4><p className="mt-1 text-sm text-muted-foreground">Required columns: destination country, weight (kg), and price. Carrier and delivery days are optional.</p></div><Button type="button" variant="outline" onClick={downloadShippingTemplate}>Download CSV template</Button></div><div className="mt-4 grid gap-3 sm:grid-cols-[12rem_1fr]"><label className="text-sm">Default partner<select className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3" value={rateCarrier} onChange={event=>setRateCarrier(event.target.value as "GUO"|"DHL")}><option value="GUO">GUO</option><option value="DHL">DHL</option></select></label><label className="text-sm">Choose CSV file<input className="mt-1 block w-full rounded-md border border-input bg-background p-2 text-sm" type="file" accept=".csv,text/csv" onChange={event=>previewShippingCsv(event.target.files?.[0])}/></label></div>{rateCsvPreview.length>0&&<div className="mt-4 space-y-3" role="status"><p className="text-sm font-medium">{rateCsvPreview.filter(row=>row.rate).length} of {rateCsvPreview.length} rows are ready to import{rateCsvPreview.some(row=>row.error)?". Fix the listed rows and upload the corrected file":"."}</p>{rateCsvPreview.some(row=>row.error)&&<ul className="max-h-40 space-y-1 overflow-y-auto rounded border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{rateCsvPreview.filter(row=>row.error).map(row=><li key={row.line}>Row {row.line}: {row.error}</li>)}</ul>}{!rateCsvPreview.some(row=>row.error)&&<div className="overflow-x-auto rounded border"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-muted/40"><tr>{["Partner","Country","Maximum weight","Price","Delivery"].map(label=><th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>{rateCsvPreview.map(row=><tr key={row.line} className="border-t"><td className="p-2">{row.rate?.carrier}</td><td className="p-2">{row.rate?.destination_country}</td><td className="p-2">{row.rate?.max_weight_kg} kg</td><td className="p-2">{Object.entries(row.rate?.fixed_prices||{}).map(([currency,amount])=>currency+" "+amount)}</td><td className="p-2">{row.rate?.transit_days_min}–{row.rate?.transit_days_max} days</td></tr>)}</tbody></table></div>}{!rateCsvPreview.some(row=>row.error)&&<Button type="button" disabled={saving==="rate-import"} onClick={()=>void saveImportedRates()}>{saving==="rate-import"?"Importing…":"Import "+rateCsvPreview.length+" rates"}</Button>}</div>}</div><h4 className="mt-6 font-medium">Or enter one rate manually</h4><form className="mt-4 grid gap-3 border border-border p-5 sm:grid-cols-2 lg:grid-cols-4" onSubmit={addShippingRate}>
          <label className="text-sm">Shipping partner<select name="carrier" className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3"><option value="GUO">GUO</option><option value="DHL">DHL</option></select></label><label className="text-sm">Destination country<select name="destination_country" required className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3"><option value="">Choose country</option>{COUNTRIES.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label><label className="text-sm">Maximum weight (kg)<Input name="max_weight_kg" type="number" min="0.01" step="0.01" required /></label><label className="text-sm">Price in destination currency<Input name="price" type="number" min="0.01" step="0.01" required /></label><label className="text-sm">Delivery min days<Input name="transit_days_min" type="number" min="1" defaultValue="3" required /></label><label className="text-sm">Delivery max days<Input name="transit_days_max" type="number" min="1" defaultValue="7" required /></label><Button className="sm:col-span-2 lg:col-span-4" disabled={saving==="rate"}>{saving==="rate"?"Saving…":"Save logistics rate"}</Button>
        </form><div className="mt-4 space-y-2">{overview.rates.map(rate=><div key={rate.id} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"><span>{rate.carrier} · {rate.zone}{rate.destination_country?" · "+rate.destination_country:" · all destinations in zone"} · up to {rate.max_weight_kg} kg</span><span>{Object.entries(rate.fixed_prices||{}).map(([currency,amount])=>currency+" "+amount).join(" · ")}</span></div>)}</div></div>
      </section>}
      {activePage === "customers" && <section id="customers" className="mt-12" aria-labelledby="customers-title">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="customers-title" className="text-2xl text-primary sm:text-3xl">Customers</h2><p className="mt-1 text-sm text-muted-foreground">Customer contact and delivery details from their latest order.</p></div>{overview.canExport && <Button variant="outline" disabled={saving === "export-customers"} onClick={() => void downloadCsv("customers")}>Export customer CSV</Button>}</div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 md:hidden">{overview.customers.map((customer,index)=><article key={customer.customer_email+index} className="min-w-0 rounded-lg border border-border bg-card p-4"><h3 className="font-medium">{[customer.customer_first_name,customer.customer_last_name].filter(Boolean).join(" ")||customer.customer_name}</h3><a className="mt-1 block break-all text-sm text-primary underline" href={`mailto:${customer.customer_email}`}>{customer.customer_email}</a><dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm"><dt className="text-muted-foreground">Phone</dt><dd className="break-all">{customer.customer_phone||"—"}</dd><dt className="text-muted-foreground">Country</dt><dd>{customer.destination_country||"—"}</dd><dt className="text-muted-foreground">Last order</dt><dd>{new Date(customer.last_order_at).toLocaleDateString()}</dd></dl></article>)}</div><div className="mt-5 hidden overflow-x-auto rounded-lg border border-border md:block"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b bg-muted/30"><tr>{["Name", "Email", "Phone", "Country", "Last order"].map((label) => <th key={label} className="p-3 font-medium">{label}</th>)}</tr></thead><tbody>{overview.customers.map((customer,index)=><tr key={customer.customer_email+index} className="border-b last:border-0"><td className="p-3">{[customer.customer_first_name,customer.customer_last_name].filter(Boolean).join(" ")||customer.customer_name}</td><td className="p-3">{customer.customer_email}</td><td className="p-3">{customer.customer_phone}</td><td className="p-3">{customer.destination_country}</td><td className="p-3">{new Date(customer.last_order_at).toLocaleDateString()}</td></tr>)}</tbody></table>{overview.customers.length===0&&<p className="p-4 text-sm text-muted-foreground">No customers yet.</p>}</div>
      </section>}
      {activePage === "reports" && <section id="reports" className="mt-12" aria-labelledby="reports-title">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="reports-title" className="text-3xl text-primary">Reports</h2><p className="mt-1 text-sm text-muted-foreground">Operational order analytics for staff.</p></div>{overview.canExport&&<Button variant="outline" disabled={saving==="export-report"} onClick={()=>void downloadCsv("report")}>Export report CSV</Button>}</div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{overview.reportStatuses.map((entry)=><div key={entry.status} className="border border-border p-4"><p className="text-sm capitalize text-muted-foreground">{entry.status.replaceAll("_"," ")}</p><p className="mt-1 text-2xl font-semibold">{entry.count}</p></div>)}</div>
        {overview.canViewFinances?<div className="mt-5 border border-gold/50 p-5"><h3 className="text-xl text-primary">Financial overview</h3><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{overview.finance?.map((entry)=><div key={entry.currency}><p className="text-sm text-muted-foreground">{entry.currency} · {entry.order_count} orders</p><p className="mt-1 text-lg font-semibold">{Number(entry.gross_total).toLocaleString(undefined,{maximumFractionDigits:2})} gross</p></div>)}</div></div>:<p className="mt-4 text-sm text-muted-foreground">Revenue, transaction totals and financial exports are restricted to Super Admin and Technical Staff.</p>}
      </section>}
      {activePage === "marketing" && <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="leads-title"><h2 id="leads-title" className="text-2xl text-primary">Custom inquiries</h2><div className="mt-4 space-y-3">{overview.leads.slice(0, 10).map((lead) => <article key={lead.id} className="border-b pb-3"><p className="font-medium">{lead.name}</p><p className="text-sm text-muted-foreground">{lead.email} · {lead.status}</p></article>)}{overview.leads.length === 0 && <p className="text-sm text-muted-foreground">No inquiries yet.</p>}</div></section>
        <section id="marketing" aria-labelledby="articles-title"><h2 id="articles-title" className="text-2xl text-primary">Marketing · Blog</h2><div className="mt-4 space-y-3">{overview.articles.slice(0, 10).map((article) => <article key={article.id} className="flex justify-between gap-3 border-b pb-3"><span className="font-medium">{article.title}</span><span className="text-sm text-muted-foreground">{article.published ? "Published" : "Draft"}</span></article>)}{overview.articles.length === 0 && <p className="text-sm text-muted-foreground">No articles yet.</p>}</div></section>
      </div>}
      <p className="mt-12 border-t pt-5 text-xs text-muted-foreground">Private records are loaded and changed through authenticated server functions with staff role checks.</p>
    </main>
  );
}

