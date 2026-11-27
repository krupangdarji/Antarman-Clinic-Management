import { ClinicLogo } from "@/components/clinic-logo";
import { CLINIC_HEADING, CLINIC_TITLE } from "@/lib/clinic-brand";
import { formatDisplayDate, type ClinicSetupRow, type PatientRow, type LabRow, type PrescriptionRow } from "@/lib/clinic-queries";
import { gujaratiDosingInstructions } from "@/lib/psychiatry";
import { PatientRiskAlert } from "@/components/patient-risk-alert";

export function PrintablePatientDocument({
  patient, setup, labs, prescriptions, showHeader = true, elementId = "print4",
}: {
  patient: PatientRow;
  setup: ClinicSetupRow | null | undefined;
  labs: LabRow[];
  prescriptions: PrescriptionRow[];
  showHeader?: boolean;
  elementId?: string;
}) {
  return (
        <article id={elementId} className="print-sheet mx-auto max-w-3xl rounded-lg border bg-card p-8 shadow-xs">
          {showHeader ? (
            <header className="flex items-start justify-between gap-6 border-b-2 border-primary/30 pb-5">
              <div>
                <h2 className="font-serif text-2xl font-bold text-foreground">
                  {CLINIC_HEADING}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">Antarman Clinic</p>
                <p className="mt-1 text-sm font-semibold">{setup?.doctor_qualification || "MD Psychiatry"}</p>
                {setup?.registration_no && <p className="mt-1 text-xs">NMC/GMC Registration: {setup.registration_no}</p>}
                {setup?.page_subtitle && (
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                    {setup.page_subtitle}
                  </p>
                )}
              </div>
              {setup?.logo_url && (
                <ClinicLogo
                  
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

          <div className="mt-4"><PatientRiskAlert flag={patient.risk_flag} /></div>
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

          <div className="mt-4 text-sm" data-pdf-keep>
            <span className="text-xs text-muted-foreground">Next Follow-up: </span>
            <span className="font-mono">{patient.next_followup_date ? formatDisplayDate(patient.next_followup_date) : "Not scheduled"}</span>
          </div>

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
          <div className="mt-5 flex flex-col gap-6">
            <section className="order-2 border-t pt-4">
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

            <section className="order-1">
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
                        <td className="py-2 px-2">{rx.dosing_frequency || rx.dosage || "—"}{rx.meal_timing && <div className="text-xs">{rx.meal_timing}</div>}<div lang="gu" className="mt-2 font-gujarati text-sm leading-relaxed">{gujaratiDosingInstructions(rx.dosing_frequency, rx.meal_timing)}</div></td>
                        <td className="py-2 pl-2">{rx.duration || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>

          <div className="mt-10 flex justify-end" data-pdf-keep><div className="min-w-40 border-t pt-2 text-center text-xs">Doctor’s Signature</div></div>
          {showHeader && (setup?.address || setup?.appointment_no) && (
            <footer className="mt-10 border-t pt-4 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
              <span className="whitespace-pre-line">{setup.address}</span>
              {setup.appointment_no && (
                <span className="font-mono font-medium">Appointments: {setup.appointment_no}</span>
              )}
            </footer>
          )}
        </article>
  );
}
