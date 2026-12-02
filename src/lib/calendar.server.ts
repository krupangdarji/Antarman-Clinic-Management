import {
  CLINIC_TIMEZONE,
  DEFAULT_SLOT_MINUTES,
  computeFreeSlots,
  type BusyInterval,
  type FreeSlot,
} from "@/lib/calendar-booking";
import { getClinicDisplayName } from "@/lib/whatsapp.server";

const CALENDAR_GATEWAY_URL = "https://connector-gateway.lovable.dev/google_calendar/calendar/v3";

function getCalendarHeaders(): Record<string, string> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const calendarKey = process.env["GOOGLE_CALENDAR_API_KEY"];
  if (!lovableKey) {
    throw new Error("LOVABLE_API_KEY is not configured.");
  }
  if (!calendarKey) {
    throw new Error("Google Calendar is not connected yet.");
  }
  return {
    Authorization: `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": calendarKey,
    "Content-Type": "application/json",
  };
}

async function queryPrimaryBusyIntervals(
  timeMin: string,
  timeMax: string,
): Promise<BusyInterval[]> {
  const headers = getCalendarHeaders();
  const response = await fetch(`${CALENDAR_GATEWAY_URL}/freeBusy`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      timeMin,
      timeMax,
      timeZone: CLINIC_TIMEZONE,
      items: [{ id: "primary" }],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Google Calendar freeBusy failed [${response.status}]: ${errorBody}`);
    throw new Error(`Google Calendar availability check failed [${response.status}]: ${errorBody}`);
  }

  const data = (await response.json()) as {
    calendars?: Record<string, { busy?: BusyInterval[]; errors?: Array<{ reason?: string }> }>;
  };
  const primary = data.calendars?.["primary"];
  if (primary?.errors?.length) {
    throw new Error(
      `Google Calendar error: ${primary.errors.map((e) => e.reason ?? "unknown").join(", ")}`,
    );
  }
  return primary?.busy ?? [];
}

export async function getAvailableSlotsForDate(dateKey: string): Promise<{
  dateKey: string;
  timeZone: string;
  slotMinutes: number;
  slots: FreeSlot[];
}> {
  const timeMin = `${dateKey}T00:00:00+05:30`;
  const timeMax = `${dateKey}T23:59:59+05:30`;
  const busyIntervals = await queryPrimaryBusyIntervals(timeMin, timeMax);
  const slots = computeFreeSlots({
    dateKey,
    busyIntervals,
    slotMinutes: DEFAULT_SLOT_MINUTES,
  });

  return {
    dateKey,
    timeZone: CLINIC_TIMEZONE,
    slotMinutes: DEFAULT_SLOT_MINUTES,
    slots,
  };
}

export async function bookGoogleCalendarSlot(params: {
  visitorName: string;
  visitorEmail: string;
  visitorPhone?: string | undefined;
  notes?: string | undefined;
  slotStartIso: string;
  slotEndIso: string;
}): Promise<{
  eventId: string;
  summary: string;
  startIso: string;
  endIso: string;
  meetLink: string | null;
  htmlLink: string | null;
}> {
  const startMs = Date.parse(params.slotStartIso);
  const endMs = Date.parse(params.slotEndIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    throw new Error("Please select a valid time slot.");
  }
  if (startMs < Date.now()) {
    throw new Error("That time slot has already passed. Please choose an upcoming slot.");
  }

  const busy = await queryPrimaryBusyIntervals(params.slotStartIso, params.slotEndIso);
  const hasConflict = busy.some((b) => {
    const bStart = Date.parse(b.start);
    const bEnd = Date.parse(b.end);
    return Number.isFinite(bStart) && Number.isFinite(bEnd) && startMs < bEnd && endMs > bStart;
  });
  if (hasConflict) {
    throw new Error("That slot was just booked. Please pick another available time.");
  }

  const clinicName = await getClinicDisplayName();
  const headers = getCalendarHeaders();
  const descriptionLines = [
    `Visitor: ${params.visitorName}`,
    `Email: ${params.visitorEmail}`,
    params.visitorPhone ? `Phone: ${params.visitorPhone}` : null,
    params.notes ? `Notes: ${params.notes}` : null,
    `Booked online via ${clinicName}`,
  ].filter((line): line is string => Boolean(line));

  const response = await fetch(
    `${CALENDAR_GATEWAY_URL}/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        summary: `Online Consultation — ${params.visitorName}`,
        description: descriptionLines.join("\n"),
        start: {
          dateTime: params.slotStartIso,
          timeZone: CLINIC_TIMEZONE,
        },
        end: {
          dateTime: params.slotEndIso,
          timeZone: CLINIC_TIMEZONE,
        },
        attendees: [
          {
            email: params.visitorEmail,
            displayName: params.visitorName,
          },
        ],
        conferenceData: {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: {
              type: "hangoutsMeet",
            },
          },
        },
      }),
    },
  );

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Google Calendar event creation failed [${response.status}]: ${errorBody}`);
    throw new Error(`Could not create calendar booking [${response.status}]: ${errorBody}`);
  }

  const created = (await response.json()) as {
    id?: string;
    summary?: string;
    htmlLink?: string;
    hangoutLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
    conferenceData?: {
      entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
    };
  };

  const videoEntry = created.conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "video" && entry.uri,
  );
  const meetLink = created.hangoutLink ?? videoEntry?.uri ?? null;

  return {
    eventId: created.id ?? "",
    summary: created.summary ?? `Online Consultation — ${params.visitorName}`,
    startIso: created.start?.dateTime ?? params.slotStartIso,
    endIso: created.end?.dateTime ?? params.slotEndIso,
    meetLink,
    htmlLink: created.htmlLink ?? null,
  };
}