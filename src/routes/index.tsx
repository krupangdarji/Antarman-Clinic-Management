import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users, UserPlus, FileBarChart2, Settings, MapPin, Phone, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClinicShell } from "@/components/clinic-shell";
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
      { title: "Main Menu — MediTrack Clinic" },
      {
        name: "description",
        content: "MediTrack clinic main menu for patient records, labs, prescriptions, and reports.",
      },
      { property: "og:title", content: "Main Menu — MediTrack Clinic" },
      {
        property: "og:description",
        content: "MediTrack clinic main menu for patient records, labs, prescriptions, and reports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MainMenuPage,
});

function MainMenuPage() {
  const { user, isStaff } = useAuth();

  const { data: setup } = useQuery({
    queryKey: ["clinic-setup", user?.id, isStaff],
    queryFn: fetchClinicSetup,
  });

  const { data: districtSummary = [] } = useQuery({
    queryKey: ["district-summary"],
    queryFn: fetchDistrictSummary,
    enabled: isStaff,
  });

  const { data: recentPatients = [] } = useQuery({
    queryKey: ["recent-patients"],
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

  const totalPatients = districtSummary.reduce((sum, r) => sum + r.total_count, 0);
  const maleCount = districtSummary.reduce((sum, r) => sum + r.male_count, 0);
  const femaleCount = districtSummary.reduce((sum, r) => sum + r.female_count, 0);

  return (
    <ClinicShell
      title="Main Menu"
      subtitle="Clinic patient records, lab investigations, prescriptions, and summary reports."
      actions={
        <Button asChild>
          <Link to="/patients/new">
            <UserPlus className="mr-2 h-4 w-4" />
            New Patient
          </Link>
        </Button>
      }
    >
      <div className="space-y-8">
        {/* Clinic identity band */}
        <section className="flex flex-col gap-5 rounded-lg border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            {setup?.logo_url && (
              <img
                src={setup.logo_url}
                alt={setup.page_title || "Doctor photo"}
                className="h-16 w-16 shrink-0 rounded-full border object-cover"
              />
            )}
            <div>
              <h2 className="font-serif text-xl font-semibold text-foreground">
                {setup?.page_title || "Clinic Profile"}
              </h2>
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
              {totalPatients.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <div className="text-xs font-medium text-muted-foreground">Male Patients</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {maleCount.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <div className="text-xs font-medium text-muted-foreground">Female Patients</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {femaleCount.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <div className="text-xs font-medium text-muted-foreground">Districts Covered</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
              {districtSummary.length}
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
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Latest Patient Records
            </h2>
            <Link to="/patients" className="text-sm font-medium text-primary hover:underline">
              View all {totalPatients.toLocaleString()}
            </Link>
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
                </tr>
              </thead>
              <tbody className="divide-y">
                {recentPatients.map((p) => (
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
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.district || "—"}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {p.primary_diagnosis || "—"}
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
