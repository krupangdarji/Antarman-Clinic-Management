import { supabase } from "@/integrations/supabase/client";

export const DEFAULT_PRIVACY_MODE = true;

export function dashboardDiagnosis(diagnosis: string, privacyMode = DEFAULT_PRIVACY_MODE) {
  return privacyMode ? "••••••" : diagnosis || "—";
}

export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export async function fetchFollowupSummary(today: string) {
  const { data, error } = await supabase.rpc("get_followup_summary", { target_date: today });
  if (error) throw error;
  const row = data?.[0];
  if (!row) throw new Error("Follow-up summary unavailable");
  return { dueToday: Number(row.due_today), overdue: Number(row.overdue) };
}