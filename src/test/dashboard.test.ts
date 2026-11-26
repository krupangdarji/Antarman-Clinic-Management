import { describe, expect, it, vi, beforeEach } from "vitest";
import { dashboardDiagnosis, localDateKey, fetchFollowupSummary } from "@/lib/dashboard";
import { supabase } from "@/integrations/supabase/client";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

describe("Dashboard confidentiality and follow-up dates", () => {
  beforeEach(() => vi.clearAllMocks());

  it("masks a diagnosis by default", () => {
    expect(dashboardDiagnosis("Depression")).toBe("••••••");
  });

  it("reveals diagnoses only when privacy mode is off", () => {
    expect(dashboardDiagnosis("Depression", false)).toBe("Depression");
    expect(dashboardDiagnosis("", true)).toBe("••••••");
  });

  it("uses the local calendar date rather than UTC for today's follow-ups", () => {
    expect(localDateKey(new Date(2026, 10, 26, 0, 5))).toBe("2026-11-26");
  });

  it("requests aggregate due-today and overdue counts for the specified date", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: [{ due_today: 2, overdue: 3 }], error: null } as never);
    expect(await fetchFollowupSummary("2026-11-26")).toEqual({ dueToday: 2, overdue: 3 });
    expect(supabase.rpc).toHaveBeenCalledWith("get_followup_summary", { target_date: "2026-11-26" });
  });

  it("does not disguise failed follow-up queries as zero counts", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: new Error("Network unavailable") } as never);
    await expect(fetchFollowupSummary("2026-11-26")).rejects.toThrow("Network unavailable");
  });
});