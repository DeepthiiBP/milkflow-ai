
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMe } from "@/hooks/use-session";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — MilkFlow AI" },
      {
        name: "description",
        content: "Your MilkFlow AI dashboard.",
      },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data: me, isLoading } = useMe();

  if (isLoading) {
    return (
      <div className="p-10 text-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (!me) {
    return <Navigate to="/auth" replace />;
  }

  if (me.role === "owner") {
    return <Navigate to="/customer" replace />;
  }

  if (me.role === "staff") {
    return <Navigate to="/staff" replace />;
  }

  return <Navigate to="/customer" replace />;
}

