import { Milk } from "lucide-react";

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-bold text-foreground">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Milk className="h-4 w-4" />
      </span>
      <span>MilkFlow <span className="text-primary">AI</span></span>
    </span>
  );
}
