import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { PatientRow, PrescriptionRow, LabRow } from "@/lib/clinic-queries";
import { FREQUENCIES, MEAL_TIMINGS, RISK_FLAGS, mseSchema } from "@/lib/psychiatry";

export type PatientVisit = Tables<"patient_visits">;
export const medicineSchema = z.object({
  prescription: z.string().trim().min(1), grammage: z.string().default(""), dosage: z.string().default(""),
  duration: z.string().default(""), dosing_frequency: z.union([z.literal(""), z.enum(FREQUENCIES)]).default(""),
  meal_timing: z.union([z.literal(""), z.enum(MEAL_TIMINGS)]).default(""),
});
export type VisitMedicine = z.infer<typeof medicineSchema>;
export const followupSchema = z.object({
  patient_id: z.number().int().positive(), visit_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  visit_type: z.literal("Follow-up"), chief_complaints: z.string(), interval_history: z.string(),
  mse_data: mseSchema, risk_flag: z.enum(RISK_FLAGS), primary_diagnosis: z.string(), secondary_diagnosis: z.string(),
  prescriptions: z.array(medicineSchema), lab_notes: z.string(), next_followup_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});
export function visitMedicines(value: unknown): VisitMedicine[] {
  const parsed = z.array(medicineSchema).safeParse(value);
  return parsed.success ? parsed.data : [];
}
export function copyVisitTreatment(visit: Pick<PatientVisit, "prescriptions" | "primary_diagnosis" | "secondary_diagnosis">) {
  return { primaryDiagnosis: visit.primary_diagnosis, secondaryDiagnosis: visit.secondary_diagnosis, medicines: visitMedicines(visit.prescriptions).map((rx) => ({ ...rx })) };
}
export function visitDocumentPatient(patient: PatientRow, visit: PatientVisit): PatientRow {
  return { ...patient, visit_date: visit.visit_date, clinical_data: [visit.chief_complaints, visit.interval_history].filter(Boolean).join("\n"),
    mental_status_exam: visit.mse_data, risk_flag: visit.risk_flag, primary_diagnosis: visit.primary_diagnosis,
    secondary_diagnosis: visit.secondary_diagnosis, next_followup_date: visit.next_followup_date };
}
export function visitDocumentPrescriptions(visit: PatientVisit): PrescriptionRow[] {
  return visitMedicines(visit.prescriptions).map((rx, index) => ({ ...rx, id: `${visit.id}-${index}`, patient_id: visit.patient_id, created_at: visit.created_at }));
}
export function visitDocumentLabs(visit: PatientVisit): LabRow[] {
  return visit.lab_notes ? [{ id: `${visit.id}-labs`, patient_id: visit.patient_id, lab: visit.lab_notes, result: "", created_at: visit.created_at }] : [];
}
export async function fetchPatientVisits(patientId: number): Promise<PatientVisit[]> {
  const visits: PatientVisit[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase.from("patient_visits").select("*").eq("patient_id", patientId)
      .order("visit_date", { ascending: false }).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, from + 499);
    if (error) throw error;
    visits.push(...data);
    if (data.length < 500) return visits;
  }
}
