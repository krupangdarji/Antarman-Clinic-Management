import { createFileRoute } from "@tanstack/react-router";
import { ClinicShell } from "@/components/clinic-shell";
import { PatientEditor } from "@/components/patient-editor";

export const Route = createFileRoute("/patients/new")({
  head: () => ({
    meta: [
      { title: "New Patient — MediTrack Clinic" },
      { name: "description", content: "Create a new clinic patient record." },
      { property: "og:title", content: "New Patient — MediTrack Clinic" },
      { property: "og:description", content: "Create a new clinic patient record." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewPatientPage,
});

function NewPatientPage() {
  return (
    <ClinicShell title="New Patient" subtitle="Register a new patient visit record.">
      <PatientEditor />
    </ClinicShell>
  );
}