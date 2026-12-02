import { createServerFn } from "@tanstack/react-start";
import { bookCalendarSlotSchema, listFreeSlotsInputSchema } from "@/lib/calendar-booking";

export const listCalendarFreeSlots = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => listFreeSlotsInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { getAvailableSlotsForDate } = await import("@/lib/calendar.server");
    return getAvailableSlotsForDate(data.dateKey);
  });

export const bookCalendarSlot = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => bookCalendarSlotSchema.parse(input))
  .handler(async ({ data }) => {
    const { bookGoogleCalendarSlot } = await import("@/lib/calendar.server");
    return bookGoogleCalendarSlot(data);
  });