import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Stethoscope,
  Ticket,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { ClinicLogo } from "@/components/clinic-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { CLINIC_HEADING, CLINIC_TITLE } from "@/lib/clinic-brand";
import { fetchClinicBranding } from "@/lib/clinic-queries";
import {
  formatIstDateLabel,
  formatIstTimeLabel,
  upcomingIstDateKeys,
  type FreeSlot,
} from "@/lib/calendar-booking";
import { bookCalendarSlot, listCalendarFreeSlots } from "@/lib/calendar.functions";

export const Route = createFileRoute("/book-slot")({
  head: () => ({
    meta: [
      { title: `Book Online Consultation — ${CLINIC_TITLE}` },
      {
        name: "description",
        content: "Choose an available Google Calendar slot and receive a Google Meet consultation invite.",
      },
      { property: "og:title", content: `Book Online Consultation — ${CLINIC_TITLE}` },
      {
        property: "og:description",
        content: "Choose an available Google Calendar slot and receive a Google Meet consultation invite.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookCalendarSlotPage,
});

function BookCalendarSlotPage() {
  const queryClient = useQueryClient();
  const listSlotsFn = useServerFn(listCalendarFreeSlots);
  const bookSlotFn = useServerFn(bookCalendarSlot);

  const dateOptions = useMemo(() => upcomingIstDateKeys(14), []);
  const [selectedDate, setSelectedDate] = useState<string>(() => dateOptions[0] ?? "2026-12-02");
  const [selectedSlot, setSelectedSlot] = useState<FreeSlot | null>(null);
  const [visitorName, setVisitorName] = useState("");
  const [visitorEmail, setVisitorEmail] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    summary: string;
    startIso: string;
    endIso: string;
    meetLink: string | null;
    htmlLink: string | null;
    visitorEmail: string;
  } | null>(null);

  const brandingQuery = useQuery({
    queryKey: ["clinic-branding-public"],
    queryFn: fetchClinicBranding,
    staleTime: 300_000,
  });

  const slotsQuery = useQuery({
    queryKey: ["calendar-free-slots", selectedDate],
    queryFn: () => listSlotsFn({ data: { dateKey: selectedDate } }),
    staleTime: 30_000,
  });

  const branding = brandingQuery.data;
  const slots = slotsQuery.data?.slots ?? [];

  async function handleBook(event: FormEvent) {
    event.preventDefault();
    if (!selectedSlot || submitting) return;
    setSubmitting(true);
    try {
      const result = await bookSlotFn({
        data: {
          visitorName,
          visitorEmail,
          ...(visitorPhone.trim() ? { visitorPhone: visitorPhone.trim() } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
          slotStartIso: selectedSlot.startIso,
          slotEndIso: selectedSlot.endIso,
        },
      });
      setConfirmed({
        summary: result.summary,
        startIso: result.startIso,
        endIso: result.endIso,
        meetLink: result.meetLink,
        htmlLink: result.htmlLink,
        visitorEmail: visitorEmail.trim(),
      });
      setSelectedSlot(null);
      setVisitorName("");
      setVisitorEmail("");
      setVisitorPhone("");
      setNotes("");
      await queryClient.invalidateQueries({ queryKey: ["calendar-free-slots", selectedDate] });
      toast.success("Slot booked and Google Meet invite sent.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not book this slot.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {branding?.logo_url ? (
              <ClinicLogo
                src={branding.logo_url}
                alt={branding.page_title || CLINIC_TITLE}
                className="h-10 w-10 shrink-0 rounded-full border object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Stethoscope className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="truncate font-serif text-xl font-semibold text-foreground">
                {CLINIC_HEADING}
              </h1>
              <p className="truncate text-xs text-muted-foreground">
                {branding?.page_title || CLINIC_TITLE}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/queue">
                <Ticket className="mr-1.5 h-3.5 w-3.5" />
                Walk-in Token Queue
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Staff Sign In</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <section className="rounded-lg border bg-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-foreground">
                Book an Online Consultation
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Pick an open 30-minute slot from the doctor’s live Google Calendar. A Google Meet link is added to your calendar invite automatically.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
              <Video className="h-3.5 w-3.5 text-primary" />
              Google Meet
            </span>
          </div>

          {confirmed && (
            <div className="mt-5 rounded-md border bg-accent/40 p-4 text-sm space-y-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                Booking Confirmed: {confirmed.summary}
              </div>
              <p className="text-muted-foreground">
                {formatIstTimeLabel(confirmed.startIso)} – {formatIstTimeLabel(confirmed.endIso)} (IST) · Calendar invite sent to{" "}
                <span className="font-medium text-foreground">{confirmed.visitorEmail}</span>.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {confirmed.meetLink && (
                  <Button asChild size="sm">
                    <a href={confirmed.meetLink} target="_blank" rel="noreferrer">
                      <Video className="mr-1.5 h-3.5 w-3.5" />
                      Join Google Meet
                    </a>
                  </Button>
                )}
                {confirmed.htmlLink && (
                  <Button asChild size="sm" variant="outline">
                    <a href={confirmed.htmlLink} target="_blank" rel="noreferrer">
                      <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                      Open in Google Calendar
                    </a>
                  </Button>
                )}
              </div>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="flex items-center gap-1.5 text-sm font-medium">
                <Calendar className="h-4 w-4 text-primary" />
                1. Choose a Date (IST)
              </Label>
              <Input
                type="date"
                aria-label="Pick consultation date"
                min={dateOptions[0]}
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(e.target.value);
                    setSelectedSlot(null);
                  }
                }}
                className="w-auto font-mono text-sm"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {dateOptions.slice(0, 7).map((dateKey) => {
                const active = dateKey === selectedDate;
                return (
                  <Button
                    key={dateKey}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    className="shrink-0"
                    onClick={() => {
                      setSelectedDate(dateKey);
                      setSelectedSlot(null);
                    }}
                  >
                    {formatIstDateLabel(dateKey)}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <Label className="flex items-center gap-1.5 text-sm font-medium">
              <Clock className="h-4 w-4 text-primary" />
              2. Pick an Available 30-Minute Slot
            </Label>

            {slotsQuery.isPending ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : slotsQuery.isError ? (
              <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
                {slotsQuery.error instanceof Error
                  ? slotsQuery.error.message
                  : "Could not load available slots from Google Calendar."}
              </div>
            ) : slots.length === 0 ? (
              <p className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
                No free slots left on {formatIstDateLabel(selectedDate)}. Please pick another day.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {slots.map((slot) => {
                  const isPicked = selectedSlot?.startIso === slot.startIso;
                  return (
                    <Button
                      key={slot.startIso}
                      type="button"
                      variant={isPicked ? "default" : "outline"}
                      className="justify-center font-mono text-xs"
                      onClick={() => setSelectedSlot(slot)}
                    >
                      {slot.label}
                    </Button>
                  );
                })}
              </div>
            )}
          </div>

          <form onSubmit={handleBook} className="mt-6 space-y-4 border-t pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">3. Your Details</h3>
              {selectedSlot ? (
                <span className="font-mono text-xs text-primary">
                  Selected: {formatIstDateLabel(selectedDate)} · {selectedSlot.label}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  Select a time slot above to continue
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="slot-visitor-name">Full Name</Label>
                <Input
                  id="slot-visitor-name"
                  required
                  placeholder="e.g. Meera Shah"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="slot-visitor-email">Email Address (for Meet Invite)</Label>
                <Input
                  id="slot-visitor-email"
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={visitorEmail}
                  onChange={(e) => setVisitorEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="slot-visitor-phone">WhatsApp / Phone (optional)</Label>
                <Input
                  id="slot-visitor-phone"
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={visitorPhone}
                  onChange={(e) => setVisitorPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="slot-visitor-notes">Brief Note (optional)</Label>
                <Textarea
                  id="slot-visitor-notes"
                  rows={2}
                  placeholder="First visit or follow-up consultation"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={!selectedSlot || submitting}>
                {submitting ? "Booking Slot…" : "Confirm Slot & Create Google Meet"}
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}