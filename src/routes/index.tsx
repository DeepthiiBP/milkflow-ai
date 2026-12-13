import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck, PauseCircle, Receipt, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/Logo";
import { formatINR, PRICE_PER_LITRE } from "@/lib/milk";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MilkFlow AI — Fresh milk delivered daily in Mysuru" },
      { name: "description", content: `Fresh milk subscriptions in Mysuru at ${formatINR(PRICE_PER_LITRE)} per litre. Pause anytime, see every delivery and bill.` },
      { property: "og:title", content: "MilkFlow AI — Fresh milk delivered daily in Mysuru" },
      { property: "og:description", content: "Daily milk subscriptions, deliveries and billing for a Mysuru dairy." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: CalendarCheck, title: "Daily subscription", text: "Choose your litres once, get fresh milk at your door every morning." },
  { icon: PauseCircle, title: "Pause & resume", text: "Travelling? Pause deliveries with one tap and resume when you're back." },
  { icon: Receipt, title: "Clear monthly bills", text: "Every litre is recorded, so your bill is always exact." },
  { icon: Truck, title: "Built for delivery staff", text: "A simple phone screen to mark each household as delivered." },
];

function Index() {
  return (
    <div className="min-h-screen bg-hero">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Logo />
        <Button asChild variant="outline" size="sm"><Link to="/auth">Sign in</Link></Button>
      </header>
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:pt-20">
        <p className="mb-3 inline-flex rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">Serving Mysuru households</p>
        <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight sm:text-6xl">
          Fresh milk, every morning. <span className="text-primary">Managed without the hassle.</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">
          Subscribe, pause, track deliveries and pay exact monthly bills — all in one place. Just {formatINR(PRICE_PER_LITRE)} per litre.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link to="/auth">Get started</Link></Button>
          <Button asChild size="lg" variant="outline"><Link to="/dashboard">Open my dashboard</Link></Button>
        </div>
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-xl border bg-card p-5 shadow-soft">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
