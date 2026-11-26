import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type ClinicSetupRow = Tables<"clinic_setup">;
export type PatientRow = Tables<"patients">;
export type LabRow = Tables<"labs">;
export type PrescriptionRow = Tables<"prescriptions">;

export interface DistrictSummaryRow {
  district: string;
  male_count: number;
  female_count: number;
  other_count: number;
  total_count: number;
}

export interface MonthSummaryRow {
  visit_year: number;
  visit_month: number;
  male_count: number;
  female_count: number;
  other_count: number;
  total_count: number;
}

export interface PatientsByDateRow {
  visit_date: string;
  total_patients: number;
}

export interface LookupOptions {
  districts: string[];
  occupations: string[];
}

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export async function fetchClinicSetup(): Promise<ClinicSetupRow | null> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) return null;
  const { data: isStaff, error: accessError } = await supabase.rpc("is_clinic_staff", {
    _user_id: sessionData.session.user.id,
  });
  if (accessError) throw accessError;
  if (!isStaff) return null;
  const { data, error } = await supabase
    .from("clinic_setup")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchClinicBranding() {
  const { data, error } = await supabase.rpc("get_clinic_branding");
  if (error) throw error;
  return data?.[0] ?? null;
}

export async function fetchDistrictSummary(): Promise<DistrictSummaryRow[]> {
  const { data, error } = await supabase.rpc("get_district_summary");
  if (error) throw error;
  return (data ?? []).map((r) => ({
    district: r.district,
    male_count: Number(r.male_count),
    female_count: Number(r.female_count),
    other_count: Number(r.other_count),
    total_count: Number(r.total_count),
  }));
}

export async function fetchMonthSummary(): Promise<MonthSummaryRow[]> {
  const { data, error } = await supabase.rpc("get_month_summary");
  if (error) throw error;
  return (data ?? []).map((r) => ({
    visit_year: Number(r.visit_year),
    visit_month: Number(r.visit_month),
    male_count: Number(r.male_count),
    female_count: Number(r.female_count),
    other_count: Number(r.other_count),
    total_count: Number(r.total_count),
  }));
}

export async function fetchPatientsByDate(
  startDate?: string,
  endDate?: string,
): Promise<PatientsByDateRow[]> {
  const args: { start_date?: string; end_date?: string } = {};
  if (startDate) args.start_date = startDate;
  if (endDate) args.end_date = endDate;
  const { data, error } = await supabase.rpc("get_patients_by_date", args);
  if (error) throw error;
  return (data ?? []).map((r) => ({
    visit_date: r.visit_date,
    total_patients: Number(r.total_patients),
  }));
}

export async function fetchLookupOptions(): Promise<LookupOptions> {
  const { data, error } = await supabase.rpc("get_patient_lookup_options");
  if (error) throw error;
  const obj = (data ?? {}) as { districts?: string[]; occupations?: string[] };
  return {
    districts: Array.isArray(obj.districts) ? obj.districts : [],
    occupations: Array.isArray(obj.occupations) ? obj.occupations : [],
  };
}

export function formatDisplayDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const monthIdx = Number(m) - 1;
  const monthLabel = MONTH_NAMES[monthIdx]?.slice(0, 3) ?? m;
  return `${d} ${monthLabel} ${y}`;
}