import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMe } from "@/hooks/use-session";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — MilkFlow AI" }, { name: "description", content: "Your MilkFlow AI dashboard." }, { property: "og:title", content: "Dashboard — MilkFlow AI" }, { property: "og:description", content: "Your MilkFlow AI dashboard." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: me, isLoading } = useMe();
  if (isLoading || !me) return <div className="p-10 text-center text-muted-foreground">Loading…</div>;
  if (me.role === "owner") return <Navigate to="/owner" replace />;
  if (me.role === "staff") return <Navigate to="/staff" replace />;
  return <Navigate to="/customer" replace />;
}
