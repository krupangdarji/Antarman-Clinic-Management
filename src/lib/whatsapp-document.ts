import type { ClinicSetupRow, PatientRow } from "@/lib/clinic-queries";
import { formatDisplayDate } from "@/lib/clinic-queries";

export type SharePatient = Pick<PatientRow, "patient_name" | "cell_no" | "visit_date" | "next_followup_date">;
export type ShareClinic = Pick<ClinicSetupRow, "page_title">;

export function normalizeIndianPhone(phone: string): string {
  let digits = phone.replace(/[\s()+.-]/g, "");
  if (digits.startsWith("0091")) digits = digits.slice(4);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    throw new Error("Add a valid 10-digit Indian mobile number to this patient’s record first.");
  }
  return `91${digits}`;
}

export function prescriptionFilename(patient: SharePatient): string {
  const name = patient.patient_name.trim().replace(/[^\p{L}\p{N}_-]+/gu, "_").slice(0, 80) || "Patient";
  const date = patient.visit_date.replace(/[^0-9-]/g, "") || "Undated";
  return `Rx_${name}_${date}.pdf`;
}

export function confidentialVisitMessage(patient: SharePatient, clinic: ShareClinic): string {
  return `Hello, this is ${clinic.page_title.trim() || "MediTrack Clinic"}. Please find your confidential visit document for ${formatDisplayDate(patient.visit_date)}. Next follow-up: ${patient.next_followup_date ? formatDisplayDate(patient.next_followup_date) : "not yet scheduled"}. Please keep this document private. Thank you.`;
}

export function whatsappVisitUrl(patient: SharePatient, clinic: ShareClinic): string {
  return `https://wa.me/${normalizeIndianPhone(patient.cell_no)}?text=${encodeURIComponent(confidentialVisitMessage(patient, clinic))}`;
}