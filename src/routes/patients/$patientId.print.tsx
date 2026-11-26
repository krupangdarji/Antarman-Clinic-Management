import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClinicShell } from "@/components/clinic-shell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  fetchClinicSetup,
  formatDisplayDate,
  type LabRow,
  type PatientRow,
  type PrescriptionRow,
} from "@/lib/clinic-queries";

export const Route = createFileRoute("/patients/$patientId/print")({
  validateSearch: (search: Record<string, unknown>): { header: "with" | "without" } => ({
    header: search["header"] === "without" ? "without" : "with",
  }),
  head: ({ params }) => ({
    meta: [
      { title: `Print Patient #${params.patientId} — MediTrack` },
      { name: "description", content: "Printable clinical prescription and lab sheet." },
      { property: "og:title", content: `Print Patient #${params.patientId} — MediTrack` },
      { property: "og:description", content: "Printable clinical prescription and lab sheet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PatientPrintPage,
});

function PatientPrintPage() {
  const { user, isStaff } = useAuth();
  const { patientId } = Route.useParams();
  const { header } = Route.useSearch();
  const idNum = Number(patientId);
  const showHeader = header === "with";

  const { data: setup } = useQuery({
    queryKey: ["clinic-setup", user?.id, isStaff],
    queryFn: fetchClinicSetup,
  });

  const { data: patient, isLoading } = useQuery({
    queryKey: ["patient", idNum],
    enabled: Number.isInteger(idNum) && idNum > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patients")
        .select("*")
        .eq("id", idNum)
        .maybeSingle();
      if (error) throw error;
      return data as PatientRow | null;
    },
  });

  const { data: labs = [] } = useQuery({
    queryKey: ["patient-labs", idNum],
    enabled: Number.isInteger(idNum) && idNum > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("labs")
        .select("*")
        .eq("patient_id", idNum)
        .order("lab", { ascending: true });
      if (error) throw error;
      return data as LabRow[];
    },
  });

  const { data: prescriptions = [] } = useQuery({
    queryKey: ["patient-prescriptions", idNum],
    enabled: Number.isInteger(idNum) && idNum > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*")
        .eq("patient_id", idNum)
        .order("prescription", { ascending: true });
      if (error) throw error;
      return data as PrescriptionRow[];
    },
  });

  return (
    <ClinicShell
      title={showHeader ? "Patient Sheet (With Header)" : "Patient Sheet (Without Title)"}
      subtitle="Print-ready clinical prescription and investigation report."
      actions={
        <>
          <Button asChild variant="outline" size="sm">
            <Link to="/patients/$patientId" params={{ patientId }}>
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back to Record
            </Link>
          </Button>
          <Button asChild variant={showHeader ? "secondary" : "outline"} size="sm">
            <Link to="/patients/$patientId/print" params={{ patientId }} search={{ header: "with" }}>
              With Header
            </Link>
          </Button>
          <Button asChild variant={!showHeader ? "secondary" : "outline"} size="sm">
            <Link
              to="/patients/$patientId/print"
              params={{ patientId }}
              search={{ header: "without" }}
            >
              Without Title (Letterhead)
            </Link>
          </Button>
          <Button type="button" size="sm" onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" />
            Print
          </Button>
        </>
      }
    >
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading patient sheet…</p>
      ) : !patient ? (
        <p className="text-sm text-destructive">Patient record not found.</p>
      ) : (
        <article className="print-sheet mx-auto max-w-3xl rounded-lg border bg-card p-8 shadow-xs">
          {showHeader ? (
            <header className="flex items-start justify-between gap-6 border-b-2 border-primary/30 pb-5">
              <div>
                <h2 className="font-serif text-2xl font-bold text-foreground">
                  {setup?.page_title || "Clinic"}
                </h2>
                {setup?.page_subtitle && (
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                    {setup.page_subtitle}
                  </p>
                )}
              </div>
              {setup?.logo_url && (
                <img
                  src={setup.logo_url}
                  alt={setup.page_title || "Clinic logo"}
                  className="h-20 w-20 shrink-0 rounded-md border object-cover"
                />
              )}
            </header>
          ) : (
            <div className="letterhead-spacer mb-6 border-b border-dashed pb-3 text-center text-xs text-muted-foreground no-print">
              Pre-printed clinic letterhead area (blank space reserved when printing)
            </div>
          )}

          {/* Patient demographic summary */}
          <section className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 border-b pb-4 text-sm sm:grid-cols-3">
            <div>
              <span className="text-xs text-muted-foreground">Patient ID: </span>
              <span className="font-mono font-semibold">#{patient.id}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Visit Date: </span>
              <span className="font-mono">{formatDisplayDate(patient.visit_date)}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Cell No: </span>
              <span className="font-mono">{patient.cell_no || "—"}</span>
            </div>
            <div className="col-span-2 sm:col-span-2">
              <span className="text-xs text-muted-foreground">Name: </span>
              <span className="font-semibold">{patient.patient_name}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Age / Gender: </span>
              <span>
                {patient.age != null ? `${patient.age} yrs` : "—"} / {patient.gender || "—"}
              </span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">District: </span>
              <span>{patient.district || "—"}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Marital Status: </span>
              <span>{patient.marital_status || "—"}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground">Occupation: </span>
              <span>{patient.occupation || "—"}</span>
            </div>
            {patient.address && (
              <div className="col-span-2 sm:col-span-3">
                <span className="text-xs text-muted-foreground">Address: </span>
                <span>{patient.address}</span>
              </div>
            )}
          </section>

          {/* Diagnosis & Clinical Data */}
          <section className="mt-5 space-y-2 border-b pb-4 text-sm">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Primary Diagnosis:{" "}
              </span>
              <span className="font-medium">{patient.primary_diagnosis || "—"}</span>
            </div>
            {patient.secondary_diagnosis && (
              <div>
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Secondary Diagnosis:{" "}
                </span>
                <span>{patient.secondary_diagnosis}</span>
              </div>
            )}
            {patient.clinical_data && (
              <div className="pt-1">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Clinical Data
                </div>
                <p className="mt-1 whitespace-pre-line text-sm">{patient.clinical_data}</p>
              </div>
            )}
          </section>

          {/* Prescription & Labs subreports */}
          <div className="mt-5 grid gap-6 sm:grid-cols-12">
            <section className="sm:col-span-4 sm:border-r sm:pr-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-primary">
                Investigations / Labs
              </h3>
              {labs.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">None ordered.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-sm">
                  {labs.map((l) => (
                    <li key={l.id} className="border-b border-dashed pb-1">
                      <div className="font-medium">{l.lab}</div>
                      {l.result && <div className="text-xs text-muted-foreground">{l.result}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="sm:col-span-8">
              <h3 className="font-serif text-base font-bold text-primary">Rx — Prescription</h3>
              {prescriptions.length === 0 ? (
                <p className="mt-2 text-xs text-muted-foreground">No medicines prescribed.</p>
              ) : (
                <table className="mt-2 w-full text-left text-sm">
                  <thead className="border-b text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-1.5 pr-2 font-medium">Medicine</th>
                      <th className="py-1.5 px-2 font-medium">Strength</th>
                      <th className="py-1.5 px-2 font-medium">Dosage</th>
                      <th className="py-1.5 pl-2 font-medium">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {prescriptions.map((rx) => (
                      <tr key={rx.id}>
                        <td className="py-2 pr-2 font-medium">{rx.prescription}</td>
                        <td className="py-2 px-2 font-mono text-xs">{rx.grammage || "—"}</td>
                        <td className="py-2 px-2">{rx.dosage || "—"}</td>
                        <td className="py-2 pl-2">{rx.duration || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          {showHeader && (setup?.address || setup?.appointment_no) && (
            <footer className="mt-10 border-t pt-4 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
              <span className="whitespace-pre-line">{setup.address}</span>
              {setup.appointment_no && (
                <span className="font-mono font-medium">Appointments: {setup.appointment_no}</span>
              )}
            </footer>
          )}
        </article>
      )}
    </ClinicShell>
  );
}