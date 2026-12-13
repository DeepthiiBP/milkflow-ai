import { Navigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useMe, type Role } from "@/hooks/use-session";
import { AppShell } from "./AppShell";

export function RoleGate({ role, title, children }: { role: Role; title: string; children: (me: { id: string; name: string }) => ReactNode }) {
  const { data: me, isLoading } = useMe();
  if (isLoading) return <div className="p-10 text-center text-muted-foreground">Loading…</div>;
  if (!me) return <Navigate to="/auth" replace />;
  if (me.role !== role) return <Navigate to="/dashboard" replace />;
  return <AppShell role={me.role} name={me.name} title={title}>{children(me)}</AppShell>;
}
