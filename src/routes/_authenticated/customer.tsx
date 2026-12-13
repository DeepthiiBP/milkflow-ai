import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, Droplet, IndianRupee, Pause, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGate } from "@/components/app/RoleGate";
import { StatCard, StatusBadge } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { billAmount, formatINR, monthKey, monthLabel, monthlyBills, PRICE_PER_LITRE, todayIST } from "@/lib/milk";

export const Route = createFileRoute("/_authenticated/customer")({
  head: () => ({ meta: [{ title: "My subscription — MilkFlow AI" }, { name: "description", content: "Your milk subscription, deliveries and bills." }, { property: "og:title", content: "My subscription — MilkFlow AI" }, { property: "og:description", content: "Your milk subscription, deliveries and bills." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <RoleGate role="customer" title="My subscription">{(me) => <CustomerView userId={me.id} />}</RoleGate>,
});

function CustomerView({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["customer", userId],
    queryFn: async () => {
      const { data: h, error } = await supabase.from("households").select("*").eq("customer_user_id", userId).maybeSingle();
      if (error) throw error;
      if (!h) return null;
      const { data: d, error: e2 } = await supabase.from("deliveries").select("id, delivery_date, litres, status, delivered_at").eq("household_id", h.id).order("delivery_date", { ascending: false }).limit(400);
      if (e2) throw e2;
      return { household: h, deliveries: d ?? [] };
    },
  });
  const toggle = useMutation({
    mutationFn: async (status: "active" | "paused") => {
      if (!data) return;
      const { error } = await supabase.rpc("set_household_status", { _household_id: data.household.id, _status: status });
      if (error) throw error;
    },
    onSuccess: (_r, status) => { toast.success(status === "paused" ? "Deliveries paused" : "Deliveries resumed"); qc.invalidateQueries({ queryKey: ["customer", userId] }); },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (!data) return (
    <div className="rounded-xl border bg-card p-6 text-center">
      <h2 className="font-semibold">Your account isn't linked to a household yet</h2>
      <p className="mt-2 text-sm text-muted-foreground">Please ask the dairy to link your account to your home address. Once linked, your subscription and bills appear here.</p>
    </div>
  );

  const { household: h, deliveries } = data;
  const bills = monthlyBills(deliveries);
  const thisMonth = monthKey(todayIST());
  const current = bills.find((b) => b.month === thisMonth) ?? { month: thisMonth, litres: 0, days: 0, amount: 0 };
  const previous = bills.filter((b) => b.month !== thisMonth);
  const paused = h.status === "paused";

  return (
    <div className="grid gap-6">
      <div className="rounded-xl border bg-card p-5 shadow-soft">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2"><h2 className="truncate text-lg font-semibold">{h.name}</h2><StatusBadge status={h.status} /></div>
            <p className="mt-1 text-sm text-muted-foreground">{h.address}</p>
            <p className="mt-3 text-sm"><b>{Number(h.daily_litres)} L</b> daily · {formatINR(PRICE_PER_LITRE)}/litre · about {formatINR(billAmount(Number(h.daily_litres)) * 30)}/month</p>
          </div>
          <Button variant={paused ? "default" : "outline"} disabled={toggle.isPending} onClick={() => toggle.mutate(paused ? "active" : "paused")}>
            {paused ? <><Play className="h-4 w-4" />Resume</> : <><Pause className="h-4 w-4" />Pause</>}
          </Button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={`Bill for ${monthLabel(thisMonth)}`} value={formatINR(current.amount)} hint="So far this month" icon={<IndianRupee className="h-4 w-4" />} />
        <StatCard label="Litres this month" value={`${current.litres} L`} icon={<Droplet className="h-4 w-4" />} />
        <StatCard label="Delivery days" value={current.days} icon={<CalendarDays className="h-4 w-4" />} />
      </div>
      <Tabs defaultValue="history">
        <TabsList><TabsTrigger value="history">Delivery history</TabsTrigger><TabsTrigger value="bills">Previous bills</TabsTrigger></TabsList>
        <TabsContent value="history">
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Litres</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {deliveries.slice(0, 31).map((d) => (
                  <TableRow key={d.id}><TableCell>{new Date(d.delivery_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</TableCell><TableCell>{Number(d.litres)} L</TableCell><TableCell>{formatINR(billAmount(Number(d.litres)))}</TableCell><TableCell><StatusBadge status={d.status} /></TableCell></TableRow>
                ))}
                {deliveries.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">No deliveries yet</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent value="bills">
          <div className="grid gap-3 sm:grid-cols-2">
            {previous.map((b) => (
              <div key={b.month} className="flex items-center justify-between rounded-xl border bg-card p-4">
                <div><div className="font-semibold">{monthLabel(b.month)}</div><div className="text-sm text-muted-foreground">{b.litres} L over {b.days} days</div></div>
                <div className="text-lg font-bold">{formatINR(b.amount)}</div>
              </div>
            ))}
            {previous.length === 0 && <p className="text-sm text-muted-foreground">No previous bills yet.</p>}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
