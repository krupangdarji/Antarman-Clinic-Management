import { describe, expect, it } from "vitest";
import {
  calculateEstimatedWaitMinutes,
  dailyFollowupReminderText,
  followupIntervalDate,
  normalizeWhatsAppDigits,
  turnAlert15mText,
} from "@/lib/queue";
import { computeFreeSlots } from "@/lib/calendar-booking";

describe("Clinic queue helpers", () => {
  it("normalizes Indian WhatsApp numbers to 91XXXXXXXXXX", () => {
    expect(normalizeWhatsAppDigits("9876543210")).toBe("919876543210");
    expect(normalizeWhatsAppDigits("+91 98765-43210")).toBe("919876543210");
    expect(normalizeWhatsAppDigits("09876543210")).toBe("919876543210");
    expect(() => normalizeWhatsAppDigits("12345")).toThrow();
  });

  it("calculates estimated wait time safely", () => {
    expect(calculateEstimatedWaitMinutes(3, 15)).toBe(45);
    expect(calculateEstimatedWaitMinutes(0, 15)).toBe(0);
    expect(calculateEstimatedWaitMinutes(-2, 15)).toBe(0);
  });

  it("computes follow-up interval dates and confidential reminder messages", () => {
    expect(followupIntervalDate("2026-12-02", 7)).toBe("2026-12-09");
    expect(followupIntervalDate("2026-12-02", 14)).toBe("2026-12-16");
    expect(
      turnAlert15mText({
        clinicName: "Antarman Clinic",
        patientName: "Asha",
        tokenNumber: 5,
        activeToken: 4,
      }),
    ).toContain("#5");
    expect(
      dailyFollowupReminderText({
        clinicName: "Antarman Clinic",
        patientName: "Asha",
        followupDate: "2026-12-09",
      }),
    ).toContain("2026-12-09");
  });
});

describe("Google Calendar free-slot computation", () => {
  it("excludes overlapping busy intervals and past slots in IST", () => {
    const dateKey = "2026-12-03";
    const nowMs = Date.parse("2026-12-03T10:00:00+05:30");
    const slots = computeFreeSlots({
      dateKey,
      nowMs,
      leadMinutes: 15,
      slotMinutes: 30,
      startHour: 9,
      startMinute: 30,
      endHour: 12,
      endMinute: 0,
      busyIntervals: [
        {
          start: "2026-12-03T10:30:00+05:30",
          end: "2026-12-03T11:30:00+05:30",
        },
      ],
    });

    // 09:30 and 10:00 are before 10:15 (now + 15m lead); 10:30-11:30 is busy; only 11:30-12:00 remains
    expect(slots).toHaveLength(1);
    expect(slots[0]?.startIso).toBe("2026-12-03T11:30:00+05:30");
    expect(slots[0]?.endIso).toBe("2026-12-03T12:00:00+05:30");
  });
});