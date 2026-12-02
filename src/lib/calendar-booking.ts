import { z } from "zod";

export const CLINIC_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_SLOT_MINUTES = 30;
export const CLINIC_START_HOUR = 9;
export const CLINIC_START_MINUTE = 30;
export const CLINIC_END_HOUR = 18;
export const CLINIC_END_MINUTE = 30;

export interface BusyInterval {
  start: string;
  end: string;
}

export interface FreeSlot {
  startIso: string;
  endIso: string;
  label: string;
}

export const listFreeSlotsInputSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date (YYYY-MM-DD)."),
});

export const bookCalendarSlotSchema = z.object({
  visitorName: z
    .string()
    .trim()
    .min(2, "Enter your full name.")
    .max(120, "Name is too long."),
  visitorEmail: z
    .string()
    .trim()
    .email("Enter a valid email address for your Google Meet invite.")
    .max(180, "Email address is too long."),
  visitorPhone: z.string().trim().max(25, "Phone number is too long.").optional(),
  notes: z.string().trim().max(500, "Notes must be under 500 characters.").optional(),
  slotStartIso: z.string().datetime({ offset: true }),
  slotEndIso: z.string().datetime({ offset: true }),
});

export function formatIstTimeLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function formatIstDateLabel(dateKey: string): string {
  const dt = new Date(`${dateKey}T12:00:00+05:30`);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: CLINIC_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
}

export function upcomingIstDateKeys(days = 14, now: Date = new Date()): string[] {
  const baseParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = Number(baseParts.find((p) => p.type === "year")?.value ?? "2026");
  const m = Number(baseParts.find((p) => p.type === "month")?.value ?? "1");
  const d = Number(baseParts.find((p) => p.type === "day")?.value ?? "1");

  const keys: string[] = [];
  for (let i = 0; i < days; i += 1) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    const yr = dt.getUTCFullYear();
    const mo = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const dy = String(dt.getUTCDate()).padStart(2, "0");
    keys.push(`${yr}-${mo}-${dy}`);
  }
  return keys;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function computeFreeSlots(params: {
  dateKey: string;
  busyIntervals: BusyInterval[];
  nowMs?: number;
  leadMinutes?: number;
  slotMinutes?: number;
  startHour?: number;
  startMinute?: number;
  endHour?: number;
  endMinute?: number;
}): FreeSlot[] {
  const slotMinutes = params.slotMinutes ?? DEFAULT_SLOT_MINUTES;
  const startHour = params.startHour ?? CLINIC_START_HOUR;
  const startMinute = params.startMinute ?? CLINIC_START_MINUTE;
  const endHour = params.endHour ?? CLINIC_END_HOUR;
  const endMinute = params.endMinute ?? CLINIC_END_MINUTE;
  const minStartMs = (params.nowMs ?? Date.now()) + (params.leadMinutes ?? 15) * 60_000;

  const busyRanges = params.busyIntervals
    .map((b) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }))
    .filter((b) => Number.isFinite(b.start) && Number.isFinite(b.end) && b.end > b.start);

  const startTotal = startHour * 60 + startMinute;
  const endTotal = endHour * 60 + endMinute;
  const slots: FreeSlot[] = [];

  for (let cursor = startTotal; cursor + slotMinutes <= endTotal; cursor += slotMinutes) {
    const sH = Math.floor(cursor / 60);
    const sM = cursor % 60;
    const eTotal = cursor + slotMinutes;
    const eH = Math.floor(eTotal / 60);
    const eM = eTotal % 60;

    const startIso = `${params.dateKey}T${pad2(sH)}:${pad2(sM)}:00+05:30`;
    const endIso = `${params.dateKey}T${pad2(eH)}:${pad2(eM)}:00+05:30`;
    const startMs = Date.parse(startIso);
    const endMs = Date.parse(endIso);

    if (startMs < minStartMs) continue;
    const overlapsBusy = busyRanges.some((b) => startMs < b.end && endMs > b.start);
    if (overlapsBusy) continue;

    slots.push({
      startIso,
      endIso,
      label: `${formatIstTimeLabel(startIso)} – ${formatIstTimeLabel(endIso)}`,
    });
  }

  return slots;
}