export const PRICE_PER_LITRE = 56;

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);
}

export function billAmount(litres: number): number {
  return Math.round(litres * PRICE_PER_LITRE * 100) / 100;
}

/** Today's date in Mysuru (IST) as YYYY-MM-DD. */

/** Today's date in Mysuru (IST) as YYYY-MM-DD. */
export function todayIST(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  return `${year}-${month}-${day}`;
}


export function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  const d = new Date(Number(y), Number(m ?? "1") - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export type DeliveryLite = { delivery_date: string; litres: number | string; status: string };

export type MonthlyBill = { month: string; litres: number; days: number; amount: number };

/** Groups delivered rows into monthly bills, newest month first. */
export function monthlyBills(rows: DeliveryLite[]): MonthlyBill[] {
  const map = new Map<string, { litres: number; days: number }>();
  for (const r of rows) {
    if (r.status !== "delivered") continue;
    const k = monthKey(r.delivery_date);
    const cur = map.get(k) ?? { litres: 0, days: 0 };
    cur.litres += Number(r.litres);
    cur.days += 1;
    map.set(k, cur);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([month, v]) => ({ month, litres: v.litres, days: v.days, amount: billAmount(v.litres) }));
}
