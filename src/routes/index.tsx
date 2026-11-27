import { ClinicLogo } from "@/components/clinic-logo";
import { CLINIC_HEADING, CLINIC_TITLE } from "@/lib/clinic-brand";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Users, UserPlus, FileBarChart2, Settings, MapPin, Phone, ArrowRight, Search, Eye, EyeOff, WifiOff, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { dashboardDiagnosis, DEFAULT_PRIVACY_MODE, fetchFollowupSummary, localDateKey } from "@/lib/dashboard";
import { ClinicShell } from "@/components/clinic-shell";
import { PatientDocumentActions } from "@/components/patient-document-actions";
import { PatientRiskAlert } from "@/components/patient-risk-alert";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  fetchClinicSetup,
  fetchDistrictSummary,
  formatDisplayDate,
  type PatientRow,
} from "@/lib/clinic-queries";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Main Menu — અંતરમન ક્લિનિક | Antarman Clinic" },
      {
        name: "description",
        content: "Antarman Clinic main menu for patient records, labs, prescriptions, and reports.",
      },
      { property: "og:title", content: "Main Menu — અંતરમન ક્લિનિક | Antarman Clinic" },
      {
        property: "og:description",
        content: "Antarman Clinic main menu for patient records, labs, prescriptions, and reports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MainMenuPage,
});

function MainMenuPage() {
  const { user, isStaff } = useAuth();
  const [privacyMode, setPrivacyMode] = useState(DEFAULT_PRIVACY_MODE);
  const [offline, setOffline] = useState(false);
  const [today, setToday] = useState(localDateKey());

  useEffect(() => setPrivacyMode(DEFAULT_PRIVACY_MODE), [user?.id, isStaff]);
  useEffect(() => {
    const updateConnection = () => setOffline(!navigator.onLine);
    const updateDate = () => setToday(localDateKey());
    updateConnection();
    updateDate();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    window.addEventListener("focus", updateDate);
    const timer = window.setInterval(updateDate, 60_000);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
      window.removeEventListener("focus", updateDate);
      window.clearInterval(timer);
    };
  }, []);

  const setupQuery = useQuery({
    queryKey: ["clinic-setup", user?.id, isStaff],
    queryFn: fetchClinicSetup,
  });

  const summaryQuery = useQuery({
    queryKey: ["district-summary", user?.id],
    queryFn: fetchDistrictSummary,
    enabled: isStaff,
  });

  const recentQuery = useQuery({
    queryKey: ["recent-patients", user?.id],
    enabled: isStaff,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patients")
        .select("*")
        .order("id", { ascending: false })
        .limit(6);
      if (error) throw error;
      return data as PatientRow[];
    },
  });

  const followupQuery = useQuery({
    queryKey: ["followup-summary", user?.id, today],
    queryFn: () => fetchFollowupSummary(today),
    enabled: isStaff,
  });
  const setup = setupQuery.data;
  const districtSummary = summaryQuery.data ?? [];
  const recentPatients = recentQuery.data ?? [];
  const queries = [setupQuery, summaryQuery, recentQuery, followupQuery];
  const hasError = queries.some((query) => query.isError);
  const retrying = queries.some((query) => query.isFetching);
  const retry = () => { queries.forEach((query) => { void query.refetch(); }); };
  const metricValue = (query: { isPending: boolean; isError: boolean }, value: number) =>
    query.isPending ? <Skeleton className="mt-2 h-7 w-16" aria-label="Loading count" /> :
    query.isError ? <span aria-label="Count unavailable">—</span> : value.toLocaleString();
  const totalPatients = districtSummary.reduce((sum, r) => sum + r.total_count, 0);

  return (
    <ClinicShell
      title="Main Menu"
      subtitle="Psychiatry outpatient care and follow-ups."
      actions={
        <>
        <Button asChild>
          <Link to="/patients/new">
            <UserPlus className="mr-2 h-4 w-4" />
            New Patient
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/patients">
            <Search className="mr-2 h-4 w-4" />
            Search / Follow-up Visit
          </Link>
        </Button>
        </>
      }
    >
      <div className="space-y-8">
        {(offline || hasError) && (
          <Alert variant="destructive">
            {offline ? <WifiOff className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            <AlertTitle>{offline ? "You’re offline" : "Unable to load clinic data"}</AlertTitle>
            <AlertDescription>
              <p>{offline ? "Reconnect to load current patient records and follow-up totals." : "Check your connection and try again. Some records or totals may be unavailable."}</p>
              <Button variant="outline" size="sm" className="mt-3" disabled={offline || retrying} onClick={retry}>
                <RefreshCw className={`mr-2 h-4 w-4 ${retrying ? "animate-spin" : ""}`} />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {/* Clinic identity band */}
        <section className="flex flex-col gap-5 rounded-lg border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            {setup?.logo_url && (
              <ClinicLogo
                src={setup.logo_url}
                alt={setup.page_title || "Doctor photo"}
                className="h-16 w-16 shrink-0 rounded-full border object-cover"
              />
            )}
            <div>
              <h2 className="font-serif text-xl font-semibold text-foreground">
                {setupQuery.isPending ? <Skeleton className="h-6 w-40" aria-label="Loading clinic profile" /> : CLINIC_HEADING}
              </h2>
              {setup?.registration_no && <p className="mt-1 text-xs">NMC/GMC Registration: {setup.registration_no}</p>}
              {setup?.page_subtitle && (
                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                  {setup.page_subtitle}
                </p>
              )}
            </div>
          </div>
          <div className="space-y-1.5 text-xs text-muted-foreground sm:text-right">
            {setup?.address && (
              <div className="flex items-start gap-1.5 sm:justify-end">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="whitespace-pre-line">{setup.address}</span>
              </div>
            )}
            {setup?.appointment_no && (
              <div className="flex items-center gap-1.5 sm:justify-end">
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="font-mono">{setup.appointment_no}</span>
              </div>
            )}
          </div>
        </section>

        {/* Key metrics */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-lg border bg-card p-4">
            <div className="text-xs font-medium text-muted-foreground">Total Patients</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {metricValue(summaryQuery, totalPatients)}
            </div>
          </div>
          <Link to="/patients" className="rounded-lg border bg-card p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Follow-ups Due Today">
            <div className="text-xs font-medium text-muted-foreground">Follow-ups Due Today</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {metricValue(followupQuery, followupQuery.data?.dueToday ?? 0)}
            </div>
          </Link>
          <Link to="/patients" className="rounded-lg border bg-card p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Overdue Follow-ups">
            <div className="text-xs font-medium text-muted-foreground">Overdue Follow-ups</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {metricValue(followupQuery, followupQuery.data?.overdue ?? 0)}
            </div>
          </Link>
          <div className="rounded-lg border bg-card p-4">
            <div className="text-xs font-medium text-muted-foreground">Districts Covered</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {metricValue(summaryQuery, districtSummary.length)}
            </div>
          </div>
        </section>

        {/* Main Menu Modules */}
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Clinic Modules
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Link
              to="/patients"
              className="group flex flex-col justify-between rounded-lg border bg-card p-5 transition-colors hover:border-primary/50"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-primary">
                  <Users className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-serif text-lg font-semibold text-foreground">
                  Patients & Prescriptions
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Search records, enter clinical data, manage lab tests and prescriptions, and print
                  patient sheets.
                </p>
              </div>
              <div className="mt-4 inline-flex items-center text-sm font-medium text-primary">
                Open Patients <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>

            <Link
              to="/reports"
              className="group flex flex-col justify-between rounded-lg border bg-card p-5 transition-colors hover:border-primary/50"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-primary">
                  <FileBarChart2 className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-serif text-lg font-semibold text-foreground">
                  Reports & Summaries
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  List of Patients, District-wise Summary, Month-wise Summary, and Patients by Date.
                </p>
              </div>
              <div className="mt-4 inline-flex items-center text-sm font-medium text-primary">
                Open Reports <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>

            <Link
              to="/setup"
              className="group flex flex-col justify-between rounded-lg border bg-card p-5 transition-colors hover:border-primary/50"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-primary">
                  <Settings className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-serif text-lg font-semibold text-foreground">
                  Clinic Setup
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Update doctor credentials, letterhead title, clinic address, appointment number,
                  and logo.
                </p>
              </div>
              <div className="mt-4 inline-flex items-center text-sm font-medium text-primary">
                Open Setup <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          </div>
        </section>

        {/* Recent Patients */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Latest Patient Records
            </h2>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" size="sm" aria-pressed={privacyMode} onClick={() => setPrivacyMode((value) => !value)}>
                {privacyMode ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
                Privacy Mode: {privacyMode ? "On" : "Off"}
              </Button>
              <Link to="/patients" className="text-sm font-medium text-primary hover:underline">
                View all{!summaryQuery.isPending && !summaryQuery.isError ? ` ${totalPatients.toLocaleString()}` : ""}
              </Link>
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">ID</th>
                  <th className="px-4 py-2.5 font-medium">Visit Date</th>
                  <th className="px-4 py-2.5 font-medium">Patient Name</th>
                  <th className="px-4 py-2.5 font-medium">District</th>
                  <th className="px-4 py-2.5 font-medium">Primary Diagnosis</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentQuery.isPending ? (
                  <tr><td colSpan={6} className="px-4 py-5"><span role="status" className="text-muted-foreground">Loading patient records…</span><Skeleton className="mt-3 h-5 w-full" /></td></tr>
                ) : recentQuery.isError ? (
                  <tr><td colSpan={6} className="px-4 py-5 text-muted-foreground">Patient records could not be loaded.</td></tr>
                ) : recentPatients.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-5 text-muted-foreground">No patient records yet.</td></tr>
                ) : recentPatients.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/40">
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">#{p.id}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{formatDisplayDate(p.visit_date)}</td>
                    <td className="px-4 py-2.5 font-medium">
                      <Link
                        to="/patients/$patientId"
                        params={{ patientId: String(p.id) }}
                        className="text-primary hover:underline"
                      >
                        {p.patient_name}
                      </Link>
                      <PatientRiskAlert flag={p.risk_flag} compact />
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.district || "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {dashboardDiagnosis(p.primary_diagnosis, privacyMode)}
                    </td>
                    <td className="px-4 py-2.5">
                      <PatientDocumentActions patient={p} setup={setup} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </ClinicShell>
  );
}
