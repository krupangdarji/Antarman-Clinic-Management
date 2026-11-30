import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClinicShell } from "@/components/clinic-shell";
import { PrintablePatientDocument } from "@/components/printable-patient-document";
import { WhatsAppDocumentButton } from "@/components/whatsapp-document-button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  fetchClinicSetup,
  type LabRow,
  type PatientRow,
  type PrescriptionRow,
} from "@/lib/clinic-queries";

export const Route = createFileRoute("/patients/$patientId/print")({
  validateSearch: (search: Record<string, unknown>): { header: "with" | "without"; visit?: string } => ({
    header: search["header"] === "without" ? "without" : "with",
    ...(typeof search["visit"] === "string" ? { visit: search["visit"] } : {}),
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

  const { data: patient, isLoading, isError: patientError } = useQuery({
    queryKey: ["patient", idNum],
    enabled: isStaff && Number.isInteger(idNum) && idNum > 0,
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

  const { data: labs = [], isPending: labsLoading, isError: labsError } = useQuery({
    queryKey: ["patient-labs", idNum],
    enabled: isStaff && Number.isInteger(idNum) && idNum > 0,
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

  const { data: prescriptions = [], isPending: prescriptionsLoading, isError: prescriptionsError } = useQuery({
    queryKey: ["patient-prescriptions", idNum],
    enabled: isStaff && Number.isInteger(idNum) && idNum > 0,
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
          <Button type="button" size="sm" disabled={!patient || labsLoading || prescriptionsLoading || labsError || prescriptionsError} onClick={() => window.print()}>
            <Printer className="mr-1.5 h-4 w-4" />
            Print
          </Button>
          {patient && <WhatsAppDocumentButton patient={patient} setup={setup} elementId="print4" ready={!labsLoading && !prescriptionsLoading && !labsError && !prescriptionsError} />}
        </>
      }
    >
      {patientError || labsError || prescriptionsError ? (
        <p role="alert" className="text-sm text-destructive">Unable to load the complete prescription. Please refresh and try again.</p>
      ) : isLoading || labsLoading || prescriptionsLoading ? (
        <p className="text-sm text-muted-foreground">Loading patient sheet…</p>
      ) : !patient ? (
        <p className="text-sm text-destructive">Patient record not found.</p>
      ) : (
        <PrintablePatientDocument patient={patient} setup={setup} labs={labs} prescriptions={prescriptions} showHeader={showHeader} elementId="print4" />
      )}
    </ClinicShell>
  );
}