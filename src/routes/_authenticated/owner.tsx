
 
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Users, Droplet, IndianRupee, Truck, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RoleGate } from "@/components/app/RoleGate";
import { StatCard, StatusBadge } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { PRICE_PER_LITRE, formatINR, todayIST } from "@/lib/milk";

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
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [staffSelections, setStaffSelections] = useState<Record<string, string>>({});

  const { data, isLoading, error } = useQuery({
    queryKey: ["owner-dashboard"],
    queryFn: async () => {
      const { data: households, error: hError } = await supabase
        .from("households").select("*").order("name");
      if (hError) throw hError;

      const { data: deliveries, error: dError } = await supabase
        .from("deliveries").select("*")
        .gte("delivery_date", todayIST().slice(0, 7) + "-01")
        .lte("delivery_date", todayIST());
      if (dError) throw dError;

      const { data: profiles, error: pError } = await supabase
        .from("profiles").select("id, full_name, email").order("full_name");
      if (pError) throw pError;

      const { data: roles, error: rError } = await supabase
        .from("user_roles").select("user_id, role");
      if (rError) throw rError;

      const customerIds = new Set(
  (roles ?? []).filter((r) => r.role === "customer").map((r) => r.user_id)
);

const staffIds = new Set(
  (roles ?? []).filter((r) => r.role === "staff").map((r) => r.user_id)
);

      return {
        households: households ?? [],
        deliveries: deliveries ?? [],
        customers: (profiles ?? []).filter((p) => customerIds.has(p.id)),
        staff: (profiles ?? []).filter((p) => staffIds.has(p.id)),
      };
    },
  });

  const linkMutation = useMutation({
    mutationFn: async ({ householdId, customerId }: {
      householdId: string;
      customerId: string;
    }) => {
      const { error } = await supabase.from("households")
        .update({ customer_user_id: customerId })
        .eq("id", householdId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Customer linked successfully");
      qc.invalidateQueries({ queryKey: ["owner-dashboard"] });
    },
    onError: (e) => toast.error(e.message),
  });

 const assignStaffMutation = useMutation({
  mutationFn: async ({ householdId, staffId }: {
    householdId: string;
    staffId: string;
  }) => {
    const { error } = await supabase
      .from("households")
      .update({ staff_user_id: staffId })
      .eq("id", householdId);

    if (error) throw error;
  },
  onSuccess: () => {
    toast.success("Delivery staff assigned successfully");
    qc.invalidateQueries({ queryKey: ["owner-dashboard"] });
  },
  onError: (e) => toast.error(e.message),
});
 

  const pauseMutation = useMutation({
    mutationFn: async ({ id, status }: {
      id: string;
      status: "active" | "paused";
    }) => {
      const { error } = await supabase.rpc("set_household_status", {
        _household_id: id, _status: status,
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
  if (error) return <p className="text-destructive">Unable to load dashboard: {(error as Error).message}</p>;

  const households = data?.households ?? [];
  const deliveries = data?.deliveries ?? [];
  const customers = data?.customers ?? [];
  const staff = data?.staff ?? [];
  const active = households.filter((h) => h.status === "active").length;
  const delivered = deliveries.filter((d) => d.status === "delivered");
  const litres = delivered.reduce((sum, d) => sum + Number(d.litres), 0);
  const revenue = litres * PRICE_PER_LITRE;

  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted-foreground">
        Welcome, {name}. Here's your dairy's current overview.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total households" value={households.length} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Active households" value={active} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Litres delivered this month" value={`${litres} L`} icon={<Droplet className="h-4 w-4" />} />
        <StatCard label="Delivery value this month" value={formatINR(revenue)} icon={<IndianRupee className="h-4 w-4" />} />
      </div>

      <section className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-semibold">Household management and customer linking</h2>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Household</TableHead>
                <TableHead>Area</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Customer account</TableHead>
                <TableHead>Delivery staff</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {households.map((h) => {
                const linked = customers.find((c) => c.id === h.customer_user_id);
                return (
                  <TableRow key={h.id}>
                    <TableCell>
                      <div className="font-medium">{h.name}</div>
                      <div className="text-xs text-muted-foreground">{h.address}</div>
                    </TableCell>
                    <TableCell>{h.area}</TableCell>
                    <TableCell>{Number(h.daily_litres)} L</TableCell>
                    <TableCell><StatusBadge status={h.status} /></TableCell>
                    <TableCell>
                      <div className="min-w-48">
                        <Select
                          value={selections[h.id] || h.customer_user_id || ""}
                          onValueChange={(value) => setSelections((old) => ({ ...old, [h.id]: value }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select customer" />
                          </SelectTrigger>
                          <SelectContent>
                            {customers.map((c) => (
                              <SelectItem key={c.id} value={c.id}>
                                {c.full_name} ({c.email})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {linked && <p className="mt-1 text-xs text-success">Linked: {linked.email}</p>}
                      </div>
                    </TableCell>
                   
                   <TableCell>
                      <div className="min-w-48 flex flex-col gap-2">
                        <Select
                          value={staffSelections[h.id] || h.staff_user_id || ""}
                          onValueChange={(value) =>
                            setStaffSelections((old) => ({ ...old, [h.id]: value }))
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select staff" />
                          </SelectTrigger>
                          <SelectContent>
                            {staff.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.full_name} ({s.email})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                    
                        <Button
                          size="sm"
                          disabled={
                            !staffSelections[h.id] ||
                            assignStaffMutation.isPending
                          }
                          onClick={() =>
                            assignStaffMutation.mutate({
                              householdId: h.id,
                              staffId: staffSelections[h.id],
                            })
                          }
                        >
                          Assign Staff
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-2">
                        <Button
                          size="sm"
                          disabled={!selections[h.id] || linkMutation.isPending}
                          onClick={() => linkMutation.mutate({
                            householdId: h.id,
                            customerId: selections[h.id],
                          })}
                        >
                          <UserPlus className="h-4 w-4" /> Link
                        </Button>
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
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {customers.length === 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            No accounts with the Customer role found. Check the user roles table.
          </p>
        )}
      </section>

     
     <section className="rounded-xl border bg-card p-4">
       <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
         <div>
           <h2 className="text-lg font-semibold">Monthly household bills</h2>
           <p className="text-sm text-muted-foreground">
             {new Date().toLocaleDateString("en-IN", {
               month: "long",
               year: "numeric",
               timeZone: "Asia/Kolkata",
             })}
           </p>
         </div>
         <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium">
           ₹56 / litre
         </span>
       </div>
     
       <div className="overflow-x-auto">
         <Table>
           <TableHeader>
             <TableRow>
               <TableHead>Household</TableHead>
               <TableHead>Delivery days</TableHead>
               <TableHead>Litres</TableHead>
               <TableHead>Monthly bill</TableHead>
             </TableRow>
           </TableHeader>
           <TableBody>
             {households.map((h) => {
               const records = delivered.filter(
                 (d) => d.household_id === h.id
               );
               const householdLitres = records.reduce(
                 (sum, d) => sum + Number(d.litres),
                 0
               );
               const amount = householdLitres * PRICE_PER_LITRE;
     
               return (
                 <TableRow key={h.id}>
                   <TableCell>
                     <div className="font-medium">{h.name}</div>
                     <div className="text-xs text-muted-foreground">
                       {h.area}
                     </div>
                   </TableCell>
                   <TableCell>{records.length}</TableCell>
                   <TableCell>{householdLitres} L</TableCell>
                   <TableCell className="font-semibold">
                     {formatINR(amount)}
                   </TableCell>
                 </TableRow>
               );
             })}
           </TableBody>
         </Table>
       </div>
     
       <div className="mt-4 flex flex-wrap justify-between gap-3 rounded-lg bg-secondary/50 p-4">
           <div>
             <p className="text-sm text-muted-foreground">
               Total monthly litres
             </p>
             <p className="text-xl font-bold">{litres} L</p>
           </div>
           <div>
             <p className="text-sm text-muted-foreground">
               Total monthly revenue
             </p>
             <p className="text-xl font-bold">{formatINR(revenue)}</p>
           </div>
         </div>
       </section>


      <section className="rounded-xl border bg-card p-4">
        <h2 className="mb-3 font-semibold">This month's delivery records</h2>
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Completed deliveries" value={delivered.length} icon={<Truck className="h-4 w-4" />} />
          <StatCard label="Billing rate" value={`${formatINR(PRICE_PER_LITRE)}/L`} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Delivery value is calculated from completed delivery records only.
        </p>
      </section>
    </div>
  );
}
