import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, MapPin, Phone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGate } from "@/components/app/RoleGate";
import { StatCard, StatusBadge } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayIST } from "@/lib/milk";

export const Route = createFileRoute("/_authenticated/staff")({
  head: () => ({ meta: [{ title: "Today's deliveries — MilkFlow AI" }, { name: "description", content: "Assigned households and today's delivery status." }, { property: "og:title", content: "Today's deliveries — MilkFlow AI" }, { property: "og:description", content: "Assigned households and today's delivery status." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <RoleGate role="staff" title="Today's deliveries">{(me) => <StaffView userId={me.id} />}</RoleGate>,
});

type Household = { id: string; name: string; address: string; area: string; phone: string; daily_litres: number; status: string };

function StaffView({ userId }: { userId: string }) {
  const today = todayIST();
  const key = ["staff", userId, today];
  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data: hs, error } = await supabase.from("households").select("id, name, address, area, phone, daily_litres, status").eq("staff_user_id", userId).order("area");
      if (error) throw error;
      const ids = (hs ?? []).map((h) => h.id);
      const { data: ds, error: e2 } = ids.length
        ? await supabase.from("deliveries").select("household_id, litres, status").eq("delivery_date", today).in("household_id", ids)
        : { data: [], error: null };
      if (e2) throw e2;
      return { households: (hs ?? []) as Household[], done: new Map((ds ?? []).map((d) => [d.household_id, Number(d.litres)])) };
    },
  });
  if (isLoading || !data) return <p className="text-muted-foreground">Loading…</p>;
  const active = data.households.filter((h) => h.status === "active");
  const doneCount = active.filter((h) => data.done.has(h.id)).length;
  const litres = [...data.done.values()].reduce((a, b) => a + b, 0);
  return (
    <div className="grid gap-5">
      <p className="-mt-3 text-sm text-muted-foreground">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" })}</p>
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Assigned" value={active.length} />
        <StatCard label="Delivered" value={`${doneCount}/${active.length}`} />
        <StatCard label="Litres" value={`${litres} L`} />
      </div>
      {data.households.length === 0 && <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">No households are assigned to you yet. The owner can assign them from Customers.</div>}
      <div className="grid gap-3">
        {data.households.map((h) => <HouseholdRow key={h.id} h={h} delivered={data.done.get(h.id)} today={today} queryKey={key} userId={userId} />)}
      </div>
    </div>
  );
}

function HouseholdRow({ h, delivered, today, queryKey, userId }: { h: Household; delivered: number | undefined; today: string; queryKey: unknown[]; userId: string }) {
  const qc = useQueryClient();
  const [qty, setQty] = useState(String(Number(h.daily_litres)));
  const mark = useMutation({
    mutationFn: async () => {
      const litres = Number(qty);
      if (!(litres > 0 && litres <= 20)) throw new Error("Enter a quantity between 0.5 and 20 litres");
      const { error } = await supabase.from("deliveries").upsert(
        { household_id: h.id, delivery_date: today, litres, status: "delivered", delivered_by: userId, delivered_at: new Date().toISOString() },
        { onConflict: "household_id,delivery_date" },
      );
      if (error) throw error;
    },
    onSuccess: () => { toast.success(`${h.name} marked delivered`); qc.invalidateQueries({ queryKey }); },
    onError: (e) => toast.error(e.message),
  });
  const paused = h.status === "paused";
  return (
    <div className={`rounded-xl border bg-card p-4 ${delivered !== undefined ? "border-success/40" : ""}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <div className="min-w-0">
          <div className="truncate font-semibold">{h.name}</div>
          <div className="mt-0.5 flex items-start gap-1 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{h.address}</span></div>
          {h.phone && <a href={`tel:${h.phone.replace(/\s/g, "")}`} className="mt-0.5 flex items-center gap-1 text-sm text-primary"><Phone className="h-3.5 w-3.5" />{h.phone}</a>}
        </div>
        {delivered !== undefined ? <StatusBadge status="delivered" /> : paused ? <StatusBadge status="paused" /> : <StatusBadge status="pending" />}
      </div>
      {!paused && (
        <div className="mt-3 flex items-center gap-2">
          <div className="relative w-28">
            <Input type="number" step="0.5" min="0.5" inputMode="decimal" aria-label="Litres delivered" value={qty} onChange={(e) => setQty(e.target.value)} className="h-11 pr-7" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">L</span>
          </div>
          <Button className="h-11 flex-1" variant={delivered !== undefined ? "outline" : "default"} disabled={mark.isPending} onClick={() => mark.mutate()}>
            <CheckCircle2 className="h-4 w-4" />{delivered !== undefined ? `Update (${delivered} L)` : "Mark delivered"}
          </Button>
        </div>
      )}
    </div>
  );
}
