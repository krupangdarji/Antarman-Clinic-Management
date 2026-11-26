import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PrintablePatientDocument } from "@/components/printable-patient-document";
import { WhatsAppDocumentButton } from "@/components/whatsapp-document-button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import type { ClinicSetupRow, PatientRow } from "@/lib/clinic-queries";

export function PatientDocumentActions({ patient, setup }: { patient: PatientRow; setup: ClinicSetupRow | null | undefined }) {
  const { isStaff, user } = useAuth();
  const documentQuery = useQuery({
    queryKey: ["patient-share-document", user?.id, patient.id, patient.updated_at],
    enabled: isStaff,
    queryFn: async () => {
      const [labs, prescriptions] = await Promise.all([
        supabase.from("labs").select("*").eq("patient_id", patient.id).order("lab"),
        supabase.from("prescriptions").select("*").eq("patient_id", patient.id).order("prescription"),
      ]);
      if (labs.error) throw labs.error;
      if (prescriptions.error) throw prescriptions.error;
      return { labs: labs.data ?? [], prescriptions: prescriptions.data ?? [] };
    },
  });
  const elementId = `print4-patient-${patient.id}`;
  return (
    <div className="flex items-center justify-end gap-1">
      <Button asChild variant="ghost" size="icon" title={`Print document for ${patient.patient_name}`}>
        <Link to="/patients/$patientId/print" params={{ patientId: String(patient.id) }} search={{ header: "with" }} aria-label={`Print document for ${patient.patient_name}`}>
          <Printer className="h-4 w-4" />
        </Link>
      </Button>
      <WhatsAppDocumentButton patient={patient} setup={setup} elementId={elementId} ready={documentQuery.isSuccess} iconOnly />
      {documentQuery.isError && <span className="text-xs text-destructive" role="alert">Document unavailable</span>}
      {documentQuery.data && (
        <div className="pdf-staging" aria-hidden="true">
          <PrintablePatientDocument patient={patient} setup={setup} labs={documentQuery.data.labs} prescriptions={documentQuery.data.prescriptions} elementId={elementId} />
        </div>
      )}
    </div>
  );
}