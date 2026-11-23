import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { whatsappLink } from "@/lib/site";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function QuoteForm({ kind = "quote", productName }: { kind?: "quote" | "bridal"; productName?: string }) {
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) || "").trim();
    const name = get("name");
    if (!name || !get("phone")) { toast.error("Please share your name and WhatsApp number."); return; }
    setBusy(true);
    // open window synchronously so popup blockers allow it
    const win = window.open("", "_blank");
    try {
      const urls: string[] = [];
      for (const file of files.slice(0, 5)) {
        const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
        const { error } = await supabase.storage.from("quote-references").upload(path, file);
        if (!error) {
          const { data } = await supabase.storage.from("quote-references").createSignedUrl(path, 60 * 60 * 24 * 365);
          if (data) urls.push(data.signedUrl);
        }
      }
      const details = {
        product: productName || null, design: get("design"), color: get("color"), size: get("size"),
        event_date: get("date") || null, party: get("party") || null, references: urls,
      };
      await supabase.from("leads").insert({ kind, name, email: get("email") || null, phone: get("phone"), message: get("design"), details });
      const lines = [
        kind === "bridal" ? "Bridal and Bridesmaids Bouquet Inquiry — BEADWITHBLESSO" : "Custom Quote Inquiry — BEADWITHBLESSO",
        `Name: ${name}`, `Phone: ${get("phone")}`, get("email") && `Email: ${get("email")}`,
        productName && `Inspired by: ${productName}`,
        `Design: ${get("design") || "-"}`, `Colour: ${get("color") || "-"}`, `Size: ${get("size") || "-"}`,
        details.event_date && `Event date: ${details.event_date}`, details.party && `Bridal party size: ${details.party}`,
        urls.length ? `References:\n${urls.join("\n")}` : null,
      ].filter(Boolean);
      const url = whatsappLink(lines.join("\n"));
      if (win) win.location.href = url; else window.location.href = url;
      toast.success("Opening WhatsApp with your details…");
      (e.target as HTMLFormElement).reset();
      setFiles([]);
    } catch {
      win?.close();
      toast.error("Something went wrong, please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="q-name">Full name *</Label><Input id="q-name" name="name" required maxLength={200} /></div>
      <div><Label htmlFor="q-phone">WhatsApp number *</Label><Input id="q-phone" name="phone" required maxLength={40} /></div>
      <div className="sm:col-span-2"><Label htmlFor="q-email">Email</Label><Input id="q-email" name="email" type="email" maxLength={255} /></div>
      <div className="sm:col-span-2"><Label htmlFor="q-design">Describe your design</Label>
        <Textarea id="q-design" name="design" rows={4} maxLength={2000} placeholder="Shape, beading style, occasion, any special touches…" /></div>
      <div><Label htmlFor="q-color">Preferred colours</Label><Input id="q-color" name="color" maxLength={200} /></div>
      <div><Label htmlFor="q-size">Size / dimensions</Label><Input id="q-size" name="size" maxLength={200} /></div>
      {kind === "bridal" && (
        <>
          <div><Label htmlFor="q-date">Wedding date</Label><Input id="q-date" name="date" type="date" /></div>
          <div><Label htmlFor="q-party">Bridesmaids (number)</Label><Input id="q-party" name="party" type="number" min={0} max={50} /></div>
        </>
      )}
      <div className="sm:col-span-2">
        <Label htmlFor="q-files">Reference images (up to 5)</Label>
        <Input id="q-files" type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} />
      </div>
      <Button type="submit" disabled={busy} className="sm:col-span-2 h-12 uppercase tracking-[0.25em]">
        {busy ? "Preparing…" : "Send via WhatsApp"}
      </Button>
    </form>
  );
}
