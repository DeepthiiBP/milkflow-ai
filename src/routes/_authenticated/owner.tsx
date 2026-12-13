

import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Users, Droplet, IndianRupee, Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGate } from "@/components/app/RoleGate";
import { StatCard, StatusBadge } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow
} from "@/components/ui/table";
import {
  PRICE_PER_LITRE, formatINR, todayIST
} from "@/lib/milk";

export const Route = createFileRoute("/_authenticated/owner")({
  head: () => ({
    meta: [
      { title: "Owner dashboard — MilkFlow AI" },
      { name: "description", content: "Manage dairy households, deliveries and billing." },
    ],
  }),
  component: () => (
    <RoleGate role="owner" title="Owner dashboard">
      {(me) => <OwnerView name={me.name} />}
    </RoleGate>
  ),
});

function OwnerView({ name }: { name: string }) {
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["owner-dashboard"],
    queryFn: async () => {
      const { data: households, error: hError } = await supabase
        .from("households")
        .select("*")
        .order("name");

      if (hError) throw hError;

      const { data: deliveries, error: dError } = await supabase
        .from("deliveries")
        .select("*")
        .gte("delivery_date", todayIST().slice(0, 7) + "-01")
        .lte("delivery_date", todayIST());

      if (dError) throw dError;

      return {
        households: households ?? [],
        deliveries: deliveries ?? [],
      };
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "active" | "paused" }) => {
      const { error } = await supabase.rpc("set_household_status", {
        _household_id: id,
        _status: status,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Household status updated");
      qc.invalidateQueries({ queryKey: ["owner-dashboard"] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <p>Loading owner dashboard...</p>;

  if (error) {
    return <p className="text-destructive">Unable to load dashboard: {(error as Error).message}</p>;
  }

  const households = data?.households ?? [];
  const deliveries = data?.deliveries ?? [];
  const active = households.filter((h) => h.status === "active").length;
  const delivered = deliveries.filter((d) => d.status === "delivered");
  const litres = delivered.reduce((sum, d) => sum + Number(d.litres), 0);
  const revenue = litres * PRICE_PER_LITRE;

  return (
    <div className="grid gap-6">
      <div>
        <p className="text-sm text-muted-foreground">
          Welcome, {name}. Here's your dairy's current overview.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total households" value={households.length} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Active households" value={active} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Litres delivered this month" value={`${litres} L`} icon={<Droplet className="h-4 w-4" />} />
        <StatCard label="Delivery value this month" value={formatINR(revenue)} icon={<IndianRupee className="h-4 w-4" />} />
      </div>

      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Household management</h2>
          <span className="text-sm text-muted-foreground">
            {formatINR(PRICE_PER_LITRE)} per litre
          </span>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Household</TableHead>
                <TableHead>Area</TableHead>
                <TableHead>Daily quantity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {households.map((h) => (
                <TableRow key={h.id}>
                  <TableCell>
                    <div className="font-medium">{h.name}</div>
                    <div className="text-xs text-muted-foreground">{h.address}</div>
                  </TableCell>
                  <TableCell>{h.area}</TableCell>
                  <TableCell>{Number(h.daily_litres)} L</TableCell>
                  <TableCell><StatusBadge status={h.status} /></TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pauseMutation.isPending}
                      onClick={() => pauseMutation.mutate({
                        id: h.id,
                        status: h.status === "paused" ? "active" : "paused",
                      })}
                    >
                      {h.status === "paused" ? "Resume" : "Pause"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {households.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">
                    No households found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-semibold">This month's delivery records</h2>
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Completed deliveries" value={delivered.length} icon={<Truck className="h-4 w-4" />} />
          <StatCard label="Billing rate" value={`${formatINR(PRICE_PER_LITRE)}/L`} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Monthly delivery value is calculated from completed delivery records only.
          Paused and undelivered days are not included.
        </p>
      </section>
    </div>
  );
}
