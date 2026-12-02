import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router";
import { ClinicShell } from "@/components/clinic-shell";
import { PatientEditor } from "@/components/patient-editor";

export const Route = createFileRoute("/patients/$patientId")({
  validateSearch: (search: Record<string, unknown>): { appointmentId?: string } =>
    typeof search["appointmentId"] === "string" && search["appointmentId"].trim()
      ? { appointmentId: search["appointmentId"].trim() }
      : {},
  head: ({ params }) => ({
    meta: [
      { title: `Patient #${params.patientId} — અંતરમન ક્લિનિક | Antarman Clinic` },
      { name: "description", content: "View and edit patient clinical record, labs, and prescriptions." },
      { property: "og:title", content: `Patient #${params.patientId} — અંતરમન ક્લિનિક | Antarman Clinic` },
      {
        property: "og:description",
        content: "View and edit patient clinical record, labs, and prescriptions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PatientDetailRoute,
});

function PatientDetailRoute() {
  const { patientId } = Route.useParams();
  const { appointmentId } = Route.useSearch();
  const matches = useMatches();
  const isPrintChild = matches.some((m) => m.routeId === "/patients/$patientId/print");

  if (isPrintChild) {
    return <Outlet />;
  }

  const parsedId = Number(patientId);
  return (
    <ClinicShell
      title={`Patient #${patientId}`}
      subtitle="Patient demographics, clinical notes, lab tests, and prescription subforms."
    >
      {Number.isInteger(parsedId) && parsedId > 0 ? (
        <PatientEditor
          key={parsedId}
          patientId={parsedId}
          {...(appointmentId ? { appointmentId } : {})}
        />
      ) : (
        <p className="text-sm text-destructive">Invalid patient ID.</p>
      )}
    </ClinicShell>
  );
}