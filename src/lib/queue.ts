import { z } from "zod";

export const FOLLOWUP_INTERVAL_DAYS = [7, 14, 21, 30] as const;
export type FollowupIntervalDays = (typeof FOLLOWUP_INTERVAL_DAYS)[number];

export const APPOINTMENT_STATUSES = [
  "waiting",
  "in_consultation",
  "completed",
  "cancelled",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export function istTodayDateKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function normalizeWhatsAppDigits(raw: string): string {
  let digits = raw.replace(/[\s()+.-]/g, "");
  if (digits.startsWith("0091")) digits = digits.slice(4);
  else if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    throw new Error("Enter a valid 10-digit Indian WhatsApp mobile number.");
  }
  return `91${digits}`;
}

export function formatPhoneForDisplay(digits: string): string {
  if (/^91\d{10}$/.test(digits)) return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  return digits;
}

export function calculateEstimatedWaitMinutes(
  patientsAhead: number,
  avgMinutesPerPatient: number,
): number {
  return Math.max(0, Math.floor(patientsAhead)) * Math.max(1, Math.floor(avgMinutesPerPatient));
}

export function followupIntervalDate(baseIsoDate: string, days: FollowupIntervalDays): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(baseIsoDate.trim());
  if (!match) throw new Error("Choose a valid visit date first.");
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const bookTokenInputSchema = z.object({
  patientName: z
    .string()
    .trim()
    .min(2, "Enter the patient's full name.")
    .max(120, "Patient name is too long."),
  whatsappNumber: z
    .string()
    .trim()
    .min(10, "Enter a 10-digit WhatsApp number.")
    .max(20, "WhatsApp number is too long."),
  originUrl: z.string().trim().max(300).optional(),
});

export const updateAvgWaitSchema = z.object({
  avgMinutesPerPatient: z.number().int().min(1).max(120),
});

export const finalizeAppointmentFollowupSchema = z.object({
  appointmentId: z.string().uuid().optional(),
  patientId: z.number().int().positive(),
  patientPhone: z.string().optional(),
  followupDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
});

export function bookingConfirmationText(params: {
  clinicName: string;
  patientName: string;
  tokenNumber: number;
  activeToken: number;
  statusUrl: string;
}): string {
  const activeText = params.activeToken > 0 ? `#${params.activeToken}` : "Not started yet";
  return `Namaste ${params.patientName}, your appointment token at ${params.clinicName} is #${params.tokenNumber}. Currently in consultation: ${activeText}. Track live queue status here: ${params.statusUrl}`;
}

export function turnAlert15mText(params: {
  clinicName: string;
  patientName: string;
  tokenNumber: number;
  activeToken: number;
}): string {
  return `Namaste ${params.patientName}, your token #${params.tokenNumber} at ${params.clinicName} is next (currently seeing #${params.activeToken}). Please be ready at the clinic within ~15 minutes.`;
}

export function dailyFollowupReminderText(params: {
  clinicName: string;
  patientName: string;
  followupDate: string;
}): string {
  return `Namaste ${params.patientName}, this is a gentle confidential reminder from ${params.clinicName} that your follow-up visit is due today (${params.followupDate}). Please book your token or contact the clinic desk.`;
}