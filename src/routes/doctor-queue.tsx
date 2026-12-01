import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Bell,
  Clock,
  ExternalLink,
  FileText,
  Play,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ClinicShell } from "@/components/clinic-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { CLINIC_TITLE } from "@/lib/clinic-brand";
import { formatDisplayDate } from "@/lib/clinic-queries";
import { formatPhoneForDisplay } from "@/lib/queue";
import {
  callNextQueuePatient,
  cancelQueueAppointment,
  getDoctorQueueState,
  triggerDailyFollowups,
  updateQueueAvgMinutes,
} from "@/lib/queue.functions";

export const Route = createFileRoute("/doctor-queue")({
  head: () => ({
    meta: [
      { title: `Doctor Queue Control — ${CLINIC_TITLE}` },
      {
        name: "description",
        content: "Manage today's consultation tokens, 15-minute turn alerts, and automated follow-up reminders.",
      },
      { property: "og:title", content: `Doctor Queue Control — ${CLINIC_TITLE}` },
      {
        property: "og:description",
        content: "Manage today's consultation tokens, 15-minute turn alerts, and automated follow-up reminders.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DoctorQueuePage,
});

function DoctorQueuePage() {
  const { isStaff } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const getQueueFn = useServerFn(getDoctorQueueState);
  const callNextFn = useServerFn(callNextQueuePatient);
  const updateAvgFn = useServerFn(updateQueueAvgMinutes);
  const cancelFn = useServerFn(cancelQueueAppointment);
  const runFollowupsFn = useServerFn(triggerDailyFollowups);

  const [callingNext, setCallingNext] = useState(false);
  const [savingAvg, setSavingAvg] = useState(false);
  const [runningFollowups, setRunningFollowups] = useState(false);
  const [avgInput, setAvgInput] = useState<string>("");

  const queueQuery = useQuery({
    queryKey: ["doctor-queue"],
    queryFn: () => getQueueFn(),
    enabled: isStaff,
    refetchInterval: 15_000,
  });

  const data = queueQuery.data;
  const appointments = data?.appointments ?? [];
  const activeAppointment = appointments.find((a) => a.status === "in_consultation") ?? null;
  const waitingCount = appointments.filter((a) => a.status === "waiting").length;
  const currentAvg = avgInput || String(data?.avgMinutesPerPatient ?? 15);

  async function handleCallNext() {
    if (callingNext) return;
    setCallingNext(true);
    try {
      const res = await callNextFn();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["doctor-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["live-queue-status"] }),
      ]);
      if (res.activeToken > 0) {
        const alertNote = res.alertToken
          ? res.alertSent
            ? ` Sent 15-min alert to Token #${res.alertToken}.`
            : ` Token #${res.alertToken} is next.`
          : "";
        toast.success(`Now calling Token #${res.activeToken} (${res.activePatientName}).${alertNote}`);
      } else {
        toast.success("Queue cleared—no more waiting tokens.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not advance the queue.");
    } finally {
      setCallingNext(false);
    }
  }

  async function handleSaveAvg() {
    const mins = Number(currentAvg);
    if (!Number.isInteger(mins) || mins < 1 || mins > 120) {
      toast.error("Enter a value between 1 and 120 minutes.");
      return;
    }
    setSavingAvg(true);
    try {
      await updateAvgFn({ data: { avgMinutesPerPatient: mins } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["doctor-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["live-queue-status"] }),
      ]);
      toast.success(`Estimated wait updated to ${mins} min per patient.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update wait estimate.");
    } finally {
      setSavingAvg(false);
    }
  }

  async function handleRunFollowups() {
    if (runningFollowups) return;
    setRunningFollowups(true);
    try {
      const res = await runFollowupsFn();
      await queryClient.invalidateQueries({ queryKey: ["doctor-queue"] });
      if (res.dueCount === 0) {
        toast.info("No follow-up reminders due today.");
      } else if (!res.whatsappConfigured) {
        toast.warning(
          `${res.dueCount} follow-up(s) due today. Connect WhatsApp Business to send automated reminders.`,
        );
      } else {
        toast.success(`Sent ${res.sentCount} of ${res.dueCount} follow-up reminder(s).`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to run follow-up reminders.");
    } finally {
      setRunningFollowups(false);
    }
  }

  function openPrescriptionTool(appt: (typeof appointments)[number]) {
    if (appt.patient_id) {
      void navigate({
        to: "/patients/$patientId",
        params: { patientId: String(appt.patient_id) },
        search: { appointmentId: appt.id },
      });
    } else {
      void navigate({
        to: "/patients/new",
        search: {
          appointmentId: appt.id,
          name: appt.patient_name,
          phone: appt.whatsapp_number,
        },
      });
    }
  }

  return (
    <ClinicShell
      title="Doctor Queue Control"
      subtitle={`Live consultation queue for ${formatDisplayDate(data?.queueDate)}`}
      actions={
        <>
          <Button type="button" onClick={handleCallNext} disabled={callingNext || queueQuery.isPending}>
            <Play className="mr-2 h-4 w-4" />
            {callingNext ? "Calling Next…" : "Call Next Patient"}
          </Button>
          <Button type="button" variant="outline" onClick={handleRunFollowups} disabled={runningFollowups}>
            <Send className="mr-2 h-4 w-4" />
            {runningFollowups ? "Running…" : "Run Today’s Follow-ups"}
          </Button>
          <Button asChild variant="outline">
            <Link to="/queue" target="_blank">
              <ExternalLink className="mr-2 h-4 w-4" />
              Patient Queue Link
            </Link>
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        {data && !data.whatsappConfigured && (
          <Alert>
            <Bell className="h-4 w-4" />
            <AlertTitle>Automated WhatsApp messages are paused</AlertTitle>
            <AlertDescription>
              Tokens, live tracking, and follow-up dates are saving normally. Connect WhatsApp Business
              in Lovable when ready to deliver automatic confirmations, 15-minute alerts, and 9:00 AM IST
              follow-up reminders.
            </AlertDescription>
          </Alert>
        )}

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border bg-card p-5">
            <div className="text-xs font-medium text-muted-foreground">Active Consultation</div>
            <div className="mt-1 font-mono text-3xl font-semibold text-primary">
              {activeAppointment ? `#${activeAppointment.token_number}` : "—"}
            </div>
            <div className="mt-1 truncate text-sm font-medium text-foreground">
              {activeAppointment ? activeAppointment.patient_name : "No patient in consultation"}
            </div>
            {activeAppointment && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => openPrescriptionTool(activeAppointment)}
              >
                <FileText className="mr-1.5 h-3.5 w-3.5" />
                Open Prescription Tool
              </Button>
            )}
          </div>

          <div className="rounded-lg border bg-card p-5">
            <div className="text-xs font-medium text-muted-foreground">Waiting Tokens</div>
            <div className="mt-1 font-mono text-3xl font-semibold text-foreground">
              {waitingCount}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Total booked today: {appointments.length}
            </p>
          </div>

          <div className="rounded-lg border bg-card p-5">
            <Label htmlFor="avg-wait-mins" className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              Avg Consultation Time (mins)
            </Label>
            <div className="mt-2 flex items-center gap-2">
              <Input
                id="avg-wait-mins"
                type="number"
                min={1}
                max={120}
                value={currentAvg}
                onChange={(e) => setAvgInput(e.target.value)}
                className="w-24 font-mono"
              />
              <Button type="button" size="sm" variant="outline" disabled={savingAvg} onClick={handleSaveAvg}>
                {savingAvg ? "Saving…" : "Update"}
              </Button>
            </div>
          </div>
        </section>

        <section className="rounded-lg border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Today’s Tokens
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void queueQuery.refetch()}
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${queueQuery.isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Token</th>
                  <th className="px-4 py-2.5">Patient</th>
                  <th className="px-4 py-2.5">WhatsApp</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">15m Alert</th>
                  <th className="px-4 py-2.5">Follow-up</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-muted-foreground">
                      No tokens booked today yet. Share the Patient Queue Link so patients can book online.
                    </td>
                  </tr>
                ) : (
                  appointments.map((appt) => (
                    <tr key={appt.id} className="hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-mono font-semibold text-primary">
                        #{appt.token_number}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-foreground">{appt.patient_name}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                        {formatPhoneForDisplay(appt.whatsapp_number)}
                      </td>
                      <td className="px-4 py-2.5 capitalize">{appt.status.replace("_", " ")}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {appt.alert_15m_sent ? "Sent" : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {appt.followup_date
                          ? `${formatDisplayDate(appt.followup_date)}${appt.followup_sent ? " (Sent)" : ""}`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openPrescriptionTool(appt)}
                          >
                            <FileText className="mr-1 h-3.5 w-3.5" />
                            Rx
                          </Button>
                          {appt.status === "waiting" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              aria-label={`Cancel token #${appt.token_number}`}
                              onClick={async () => {
                                try {
                                  await cancelFn({ data: { appointmentId: appt.id } });
                                  await queryClient.invalidateQueries({ queryKey: ["doctor-queue"] });
                                  toast.success(`Token #${appt.token_number} cancelled.`);
                                } catch (err) {
                                  toast.error(err instanceof Error ? err.message : "Cancel failed.");
                                }
                              }}
                            >
                              <XCircle className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </ClinicShell>
  );
}