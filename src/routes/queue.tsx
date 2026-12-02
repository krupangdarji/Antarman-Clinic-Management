import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Calendar, CheckCircle2, Phone, Stethoscope, Ticket } from "lucide-react";
import { toast } from "sonner";
import { ClinicLogo } from "@/components/clinic-logo";
import { LiveQueueTracker } from "@/components/live-queue-tracker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CLINIC_HEADING, CLINIC_TITLE } from "@/lib/clinic-brand";
import { fetchClinicBranding } from "@/lib/clinic-queries";
import { bookQueueToken } from "@/lib/queue.functions";

export const Route = createFileRoute("/queue")({
  validateSearch: (search: Record<string, unknown>): { token?: number } => {
    const raw = Number(search["token"]);
    return Number.isInteger(raw) && raw > 0 ? { token: raw } : {};
  },
  head: () => ({
    meta: [
      { title: `Live Queue & Token Booking — ${CLINIC_TITLE}` },
      {
        name: "description",
        content: "Book your daily appointment token and track live consultation status at Antarman Clinic.",
      },
      { property: "og:title", content: `Live Queue & Token Booking — ${CLINIC_TITLE}` },
      {
        property: "og:description",
        content: "Book your daily appointment token and track live consultation status at Antarman Clinic.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PublicQueuePage,
});

function PublicQueuePage() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const bookTokenFn = useServerFn(bookQueueToken);

  const [patientName, setPatientName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookedToken, setBookedToken] = useState<{
    tokenNumber: number;
    whatsappSent: boolean;
    whatsappConfigured: boolean;
  } | null>(null);

  const brandingQuery = useQuery({
    queryKey: ["clinic-branding-public"],
    queryFn: fetchClinicBranding,
    staleTime: 300_000,
  });

  const activeTrackedToken = bookedToken?.tokenNumber ?? token;
  const branding = brandingQuery.data;

  async function handleBook(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const result = await bookTokenFn({
        data: {
          patientName,
          whatsappNumber,
          ...(typeof window !== "undefined" ? { originUrl: window.location.origin } : {}),
        },
      });
      setBookedToken({
        tokenNumber: result.tokenNumber,
        whatsappSent: result.whatsappSent,
        whatsappConfigured: result.whatsappConfigured,
      });
      setPatientName("");
      setWhatsappNumber("");
      await queryClient.invalidateQueries({ queryKey: ["live-queue-status"] });
      await navigate({
        to: "/queue",
        search: { token: result.tokenNumber },
        replace: true,
      });
      toast.success(`Token #${result.tokenNumber} booked successfully.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not book token. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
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
              <Link to="/book-slot">
                <Calendar className="mr-1.5 h-3.5 w-3.5" />
                Online Meet Slot
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">Staff Sign In</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <LiveQueueTracker tokenNumber={activeTrackedToken} />

        <section className="rounded-lg border bg-card p-6">
          <div className="mb-5 flex items-center gap-2">
            <Ticket className="h-5 w-5 text-primary" />
            <div>
              <h2 className="font-serif text-xl font-semibold text-foreground">
                Book Today’s Clinic Token
              </h2>
              <p className="text-sm text-muted-foreground">
                Tokens reset to #1 every morning. Enter your name and WhatsApp number to get your token.
              </p>
            </div>
          </div>

          {bookedToken && (
            <div className="mb-5 rounded-md border bg-accent/40 p-4 text-sm">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                Your Token is #{bookedToken.tokenNumber}
              </div>
              <p className="mt-1 text-muted-foreground">
                {bookedToken.whatsappSent
                  ? "A WhatsApp confirmation with your live queue link has been sent."
                  : !bookedToken.whatsappConfigured
                    ? "Keep this page open to track your live turn—automated WhatsApp delivery activates once the clinic connects WhatsApp Business."
                    : "Your token is confirmed. Keep this page open to track your live turn."}
              </p>
            </div>
          )}

          <form onSubmit={handleBook} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="queue-patient-name">Patient Full Name</Label>
              <Input
                id="queue-patient-name"
                required
                placeholder="e.g. Rameshbhai Patel"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="queue-whatsapp-number">10-digit WhatsApp Number</Label>
              <Input
                id="queue-whatsapp-number"
                type="tel"
                inputMode="numeric"
                required
                placeholder="e.g. 9876543210"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
              {branding?.appointment_no ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  Clinic Desk: <span className="font-mono">{branding.appointment_no}</span>
                </span>
              ) : (
                <span />
              )}
              <Button type="submit" disabled={submitting}>
                {submitting ? "Generating Token…" : "Get My Token"}
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}