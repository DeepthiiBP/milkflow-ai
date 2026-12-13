
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Users, Droplet, IndianRupee, CalendarDays } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { RoleGate } from "@/components/app/RoleGate";
import { StatCard, StatusBadge } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import {
  formatINR,
  PRICE_PER_LITRE,
  todayIST,
  monthKey,
} from "@/lib/milk";

export const Route = createFileRoute("/_authenticated/owner")({
  head: () => ({
    meta: [
      { title: "Owner Dashboard — MilkFlow AI" },
      {
        name: "description",
        content: "Manage households, deliveries and dairy billing.",
      },
    ],
  }),
  component: () => (
    <RoleGate role="owner" title="Owner Dashboard">
      {(me) => <OwnerView userId={me.id} />}
    </RoleGate>
  ),
});

type Household = {
  id: string;
  name: string;
  address: string;
  area: string;
  phone: string;
  daily_litres: number;
  status: string;
  customer_user_id: string | null;
};

type CustomerProfile = {
  id: string;
  full_name: string;
  email: string;
};

function OwnerView({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const currentMonth = monthKey(todayIST());

  const { data, isLoading, error } = useQuery({
    queryKey: ["owner-dashboard", userId, currentMonth],
    queryFn: async () => {
      const { data: households, error: hError } = await supabase
        .from("households")
        .select("*")
        .order("area");

      if (hError) throw hError;

      const { data: deliveries, error: dError } = await supabase
        .from("deliveries")
        .select("id, household_id, delivery_date, litres, status")
        .gte("delivery_date", `${currentMonth}-01`)
        .lte("delivery_date", `${currentMonth}-31`);

      if (dError) throw dError;

      // Customer profiles are optional for displaying the dashboard.
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, email");

      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role");

      const customerIds = new Set(
        (roles ?? [])
          .filter((r) => r.role === "customer")
          .map((r) => r.user_id)
      );

      const customers = ((profiles ?? []) as CustomerProfile[]).filter(
        (p) => customerIds.has(p.id)
      );

      return {
        households: (households ?? []) as Household[],
        deliveries: deliveries ?? [],
        customers,
      };
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "active" | "paused";
    }) => {
      const { error } = await supabase.rpc("set_household_status", {
        _household_id: id,
        _status: status,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Household status updated");
      qc.invalidateQueries({ queryKey: ["owner-dashboard", userId] });
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <p>Loading dashboard…</p>;

  if (error) {
    return (
      <p className="rounded-lg border p-4 text-sm text-destructive">
        Could not load dashboard: {error.message}
      </p>
    );
  }

  if (!data) return <p>No dashboard data available.</p>;

  const activeHouseholds = data.households.filter(
    (h) => h.status === "active"
  );

  const delivered = data.deliveries.filter(
    (d) => d.status === "delivered"
  );

  const totalLitres = delivered.reduce(
    (sum, d) => sum + Number(d.litres),
    0
  );

  const totalBill = totalLitres * PRICE_PER_LITRE;

  return (
    <div className="grid gap-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total households"
          value={data.households.length}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Active subscriptions"
          value={activeHouseholds.length}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Litres delivered this month"
          value={`${totalLitres} L`}
          icon={<Droplet className="h-4 w-4" />}
        />
        <StatCard
          label="Delivery value this month"
          value={formatINR(totalBill)}
          hint={`${formatINR(PRICE_PER_LITRE)} per litre`}
          icon={<IndianRupee className="h-4 w-4" />}
        />
      </div>

      <section className="rounded-xl border bg-card p-4">
        <div className="mb-4 flex items-center gap-2">
          <CalendarDays className="h-5 w-5" />
          <h2 className="text-lg font-semibold">
            Monthly delivery summary
          </h2>
        </div>

        <p className="text-sm text-muted-foreground">
          {delivered.length} completed delivery records · {totalLitres} litres
          · {formatINR(totalBill)} total delivery value
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Calculated from completed delivery records at ₹
          {PRICE_PER_LITRE} per litre.
        </p>
      </section>

      <section>
        <div className="mb-3">
          <h2 className="text-lg font-semibold">Household management</h2>
          <p className="text-sm text-muted-foreground">
            View subscriptions, link customer accounts and manage delivery
            status.
          </p>
        </div>

        <div className="grid gap-3">
          {data.households.map((household) => (
            <HouseholdCard
              key={household.id}
              household={household}
              customers={data.customers}
              onToggle={(status) =>
                pauseMutation.mutate({
                  id: household.id,
                  status,
                })
              }
              isUpdating={pauseMutation.isPending}
              onLink={async (customerId) => {
                const { error } = await supabase
                  .from("households")
                  .update({ customer_user_id: customerId || null })
                  .eq("id", household.id);

                if (error) {
                  toast.error(error.message);
                  return;
                }

                toast.success("Customer account linked");
                qc.invalidateQueries({
                  queryKey: ["owner-dashboard", userId],
                });
              }}
            />
          ))}
        </div>

        {data.households.length === 0 && (
          <p className="rounded-lg border p-5 text-center text-sm text-muted-foreground">
            No households found.
          </p>
        )}
      </section>
    </div>
  );
}

function HouseholdCard({
  household,
  customers,
  onToggle,
  isUpdating,
  onLink,
}: {
  household: Household;
  customers: CustomerProfile[];
  onToggle: (status: "active" | "paused") => void;
  isUpdating: boolean;
  onLink: (customerId: string) => void;
}) {
  const [selectedCustomer, setSelectedCustomer] = useState(
    household.customer_user_id ?? ""
  );

  const litres = Number(household.daily_litres);
  const estimatedMonthly = litres * PRICE_PER_LITRE * 30;

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{household.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {household.address}
          </p>
          <p className="text-sm text-muted-foreground">
            {household.area} · {household.phone}
          </p>
          <p className="mt-2 text-sm">
            <b>{litres} L/day</b> · Estimated monthly value:{" "}
            <b>{formatINR(estimatedMonthly)}</b>
          </p>
        </div>

        <StatusBadge status={household.status} />
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <select
          value={selectedCustomer}
          onChange={(e) => setSelectedCustomer(e.target.value)}
          className="h-10 min-w-0 rounded-md border bg-background px-3 text-sm"
        >
          <option value="">No customer linked</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.full_name} ({customer.email})
            </option>
          ))}
        </select>

        <Button
          variant="outline"
          onClick={() => onLink(selectedCustomer)}
        >
          Link customer
        </Button>

        <Button
          variant="outline"
          disabled={isUpdating}
          onClick={() =>
            onToggle(
              household.status === "paused" ? "active" : "paused"
            )
          }
        >
          {household.status === "paused" ? "Resume" : "Pause"}
        </Button>
      </div>

      {customers.length === 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          No customer-role accounts are available to link. Create or assign a
          customer account first.
        </p>
      )}
    </div>
  );
}
