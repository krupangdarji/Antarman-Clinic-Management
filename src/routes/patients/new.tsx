import { createFileRoute } from "@tanstack/react-router";
import { ClinicShell } from "@/components/clinic-shell";
import { PatientEditor } from "@/components/patient-editor";

export const Route = createFileRoute("/patients/new")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { appointmentId?: string; name?: string; phone?: string } => {
    const result: { appointmentId?: string; name?: string; phone?: string } = {};
    if (typeof search["appointmentId"] === "string" && search["appointmentId"].trim()) {
      result.appointmentId = search["appointmentId"].trim();
    }
    if (typeof search["name"] === "string" && search["name"].trim()) {
      result.name = search["name"].trim();
    }
    if (typeof search["phone"] === "string" && search["phone"].trim()) {
      result.phone = search["phone"].trim();
    }
    return result;
  },
  head: () => ({
    meta: [
      { title: "New Patient — અંતરમન ક્લિનિક | Antarman Clinic" },
      { name: "description", content: "Create a new clinic patient record." },
      { property: "og:title", content: "New Patient — અંતરમન ક્લિનિક | Antarman Clinic" },
      { property: "og:description", content: "Create a new clinic patient record." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewPatientPage,
});

function NewPatientPage() {
  const { appointmentId, name, phone } = Route.useSearch();
  return (
    <ClinicShell title="New Patient" subtitle="Register a new patient visit record.">
      <PatientEditor
        {...(appointmentId ? { appointmentId } : {})}
        {...(name ? { initialName: name } : {})}
        {...(phone ? { initialPhone: phone } : {})}
      />
    </ClinicShell>
  );
}