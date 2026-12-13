import { describe, expect, it } from "vitest";
import { billAmount, monthlyBills } from "@/lib/milk";

describe("milk billing", () => {
  it("charges ₹56 per litre", () => {
    expect(billAmount(1)).toBe(56);
    expect(billAmount(1.5)).toBe(84);
  });
  it("bills only delivered litres per month", () => {
    const bills = monthlyBills([
      { delivery_date: "2026-11-01", litres: 2, status: "delivered" },
      { delivery_date: "2026-11-02", litres: 2, status: "missed" },
      { delivery_date: "2026-12-01", litres: "1.5", status: "delivered" },
    ]);
    expect(bills).toEqual([
      { month: "2026-12", litres: 1.5, days: 1, amount: 84 },
      { month: "2026-11", litres: 2, days: 1, amount: 112 },
    ]);
  });
});
