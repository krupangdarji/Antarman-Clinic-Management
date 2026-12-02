import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Copy, Printer, Trash2, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MentalStatusFields } from "@/components/mental-status-fields";
import { DiagnosisPicker } from "@/components/diagnosis-picker";
import { ClinicDatePicker } from "@/components/clinic-date-picker";
import { PatientRiskAlert } from "@/components/patient-risk-alert";
import { PrintablePatientDocument } from "@/components/printable-patient-document";
import { WhatsAppDocumentButton } from "@/components/whatsapp-document-button";
import { fetchPatientVisits, copyVisitTreatment, followupSchema, visitDocumentPatient, visitDocumentPrescriptions, visitDocumentLabs, visitMedicines, type VisitMedicine } from "@/lib/patient-visits";
import { fetchClinicSetup, formatDisplayDate, type PatientRow } from "@/lib/clinic-queries";
import { FREQUENCIES, MEAL_TIMINGS, RISK_FLAGS, parseMse, type MentalStatusExam } from "@/lib/psychiatry";
import { localDateKey } from "@/lib/dashboard";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { completeAppointmentFollowup } from "@/lib/queue.functions";

const emptyMedicine = (): VisitMedicine => ({ prescription: "", grammage: "", dosage: "", duration: "", dosing_frequency: "", meal_timing: "" });
export function PatientVisitHistory({
  patient,
  appointmentId,
}: {
  patient: PatientRow;
  appointmentId?: string;
}) {
  const { user, isStaff } = useAuth();
  const cache = useQueryClient();
  const syncQueueFollowupFn = useServerFn(completeAppointmentFollowup);
  const visits = useQuery({ queryKey: ["patient-visits", user?.id, patient.id], queryFn: () => fetchPatientVisits(patient.id), enabled: isStaff });
  const setup = useQuery({ queryKey: ["clinic-setup", user?.id, isStaff], queryFn: fetchClinicSetup });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState(localDateKey);
  const [complaints, setComplaints] = useState("");
  const [history, setHistory] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [secondary, setSecondary] = useState("");
  const [mse, setMse] = useState<MentalStatusExam>({});
  const [risk, setRisk] = useState<(typeof RISK_FLAGS)[number]>("None");
  const [followup, setFollowup] = useState("");
  const [labs, setLabs] = useState("");
  const [medicines, setMedicines] = useState<VisitMedicine[]>([]);
  function changeMedicine(index: number, key: keyof VisitMedicine, value: string) {
    setMedicines((rows) => rows.map((rx, i) => i === index ? { ...rx, [key]: value } : rx));
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!isStaff || saving) return;
    const parsed = followupSchema.safeParse({ patient_id: patient.id, visit_date: date, visit_type: "Follow-up", chief_complaints: complaints,
      interval_history: history, mse_data: mse, risk_flag: risk, primary_diagnosis: diagnosis, secondary_diagnosis: secondary,
      prescriptions: medicines, lab_notes: labs, next_followup_date: followup || null });
    if (!parsed.success) { toast.error("Check the visit date and complete each medicine name."); return; }
    setSaving(true);
    const { error } = await supabase.from("patient_visits").insert(parsed.data);
    setSaving(false);
    if (error) { toast.error("Visit could not be saved: " + error.message); return; }
    void syncQueueFollowupFn({
      data: {
        ...(appointmentId ? { appointmentId } : {}),
        patientId: patient.id,
        ...(patient.cell_no ? { patientPhone: patient.cell_no } : {}),
        followupDate: parsed.data.next_followup_date,
      },
    })
      .then(() => cache.invalidateQueries({ queryKey: ["doctor-queue"] }))
      .catch(() => undefined);
    await Promise.all(["patient-visits", "patient", "patients-list", "recent-patients", "followup-summary", "visited-today", "today-followups", "patient-share-document"].map((key) => cache.invalidateQueries({ queryKey: [key] })));
    setOpen(false); setComplaints(""); setHistory(""); setDiagnosis(""); setSecondary(""); setMse({}); setRisk("None"); setFollowup(""); setLabs(""); setMedicines([]);
    toast.success("Follow-up visit saved. Previous visits remain unchanged.");
  }
  return <section className="min-w-0 space-y-6 border-t pt-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-serif text-xl font-semibold">Past Visits &amp; History</h2>
      <Button type="button" disabled={!visits.isSuccess || open} onClick={() => { setDate(localDateKey()); setOpen(true); }}><Plus className="mr-2 h-4 w-4" />Record New Follow-up Visit</Button>
    </div>
    {open && <form onSubmit={save} className="min-w-0 space-y-5 border-y py-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">New Follow-up Visit</h3><Button type="button" variant="outline" disabled={!visits.data?.[0]} onClick={() => { const last = visits.data?.[0]; if (!last) return; const copy = copyVisitTreatment(last); setDiagnosis(copy.primaryDiagnosis); setSecondary(copy.secondaryDiagnosis); setMedicines(copy.medicines); }}><Copy className="mr-2 h-4 w-4" />Copy Last Visit’s Prescription &amp; Diagnosis</Button></div>
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="followup-visit-date">Visit Date</Label><Input id="followup-visit-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="space-y-2"><Label>Next Follow-up Date</Label><ClinicDatePicker label="Follow-up visit next date" value={followup} onChange={setFollowup} /></div>
        <div className="space-y-2"><Label htmlFor="visit-complaints">Chief Complaints</Label><Textarea id="visit-complaints" value={complaints} onChange={(e) => setComplaints(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="visit-history">Interval History</Label><Textarea id="visit-history" value={history} onChange={(e) => setHistory(e.target.value)} /></div>
        <div className="space-y-2"><Label>Primary Diagnosis</Label><DiagnosisPicker label="Follow-up primary diagnosis" value={diagnosis} onChange={setDiagnosis} /></div>
        <div className="space-y-2"><Label>Secondary Diagnosis</Label><DiagnosisPicker label="Follow-up secondary diagnosis" value={secondary} onChange={setSecondary} /></div>
      </div>
      <MentalStatusFields value={mse} onChange={setMse} />
      <div className="space-y-2"><Label>Risk Assessment</Label><Select value={risk} onValueChange={(v) => { const option = RISK_FLAGS.find((r) => r === v); if (option) setRisk(option); }}><SelectTrigger aria-label="Follow-up risk assessment"><SelectValue /></SelectTrigger><SelectContent>{RISK_FLAGS.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-3"><h3 className="font-semibold">Prescription</h3>{medicines.map((rx, index) => <div key={index} className="grid min-w-0 gap-2 border-b pb-3 sm:grid-cols-3">
        <Input aria-label={`Medicine ${index + 1}`} placeholder="Medicine" value={rx.prescription} required onChange={(e) => changeMedicine(index, "prescription", e.target.value)} />
        <Input aria-label={`Strength ${index + 1}`} placeholder="Strength" value={rx.grammage} onChange={(e) => changeMedicine(index, "grammage", e.target.value)} />
        <Input aria-label={`Duration ${index + 1}`} placeholder="Duration" value={rx.duration} onChange={(e) => changeMedicine(index, "duration", e.target.value)} />
        <Select value={rx.dosing_frequency || "custom"} onValueChange={(v) => changeMedicine(index, "dosing_frequency", v === "custom" ? "" : v)}><SelectTrigger aria-label={`Dosing frequency ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="custom">Custom dosage</SelectItem>{FREQUENCIES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select>
        <Select value={rx.meal_timing || "none"} onValueChange={(v) => changeMedicine(index, "meal_timing", v === "none" ? "" : v)}><SelectTrigger aria-label={`Meal timing ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Meal timing</SelectItem>{MEAL_TIMINGS.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select>
        <div className="flex min-w-0 gap-2"><Input aria-label={`Custom dosage ${index + 1}`} placeholder="Custom dosage" value={rx.dosage} onChange={(e) => changeMedicine(index, "dosage", e.target.value)} /><Button type="button" variant="ghost" size="icon" aria-label={`Remove medicine ${index + 1}`} onClick={() => setMedicines((rows) => rows.filter((_, i) => i !== index))}><Trash2 className="h-4 w-4" /></Button></div>
      </div>)}<Button type="button" variant="outline" onClick={() => setMedicines((rows) => [...rows, emptyMedicine()])}><Plus className="mr-2 h-4 w-4" />Add Medicine</Button></div>
      <div className="space-y-2"><Label htmlFor="visit-labs">Investigations / Lab Notes</Label><Textarea id="visit-labs" value={labs} onChange={(e) => setLabs(e.target.value)} /></div>
      <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={saving} onClick={() => { if (window.confirm("Discard this unsaved follow-up visit?")) setOpen(false); }}><X className="mr-2 h-4 w-4" />Cancel</Button><Button type="submit" disabled={saving}><Save className="mr-2 h-4 w-4" />{saving ? "Saving…" : "Save Follow-up Visit"}</Button></div>
    </form>}
    {visits.isPending ? <p role="status">Loading visits…</p> : visits.isError ? <div role="alert" className="text-destructive">Visit history could not be loaded.<Button variant="outline" className="ml-2" onClick={() => void visits.refetch()}>Retry</Button></div> : !visits.data.length ? <p className="text-muted-foreground">No visits recorded.</p> : <ol className="space-y-6 border-l pl-4 sm:pl-6">{visits.data.map((visit) => {
      const documentPatient = visitDocumentPatient(patient, visit);
      const elementId = `visit-document-${visit.id}`;
      return <li key={visit.id} className="min-w-0 border-b pb-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{formatDisplayDate(visit.visit_date)} · {visit.visit_type}</h3><PatientRiskAlert flag={visit.risk_flag} compact /></div><div className="flex flex-wrap gap-2"><Button asChild variant="outline" size="sm"><Link to="/patients/$patientId/print" params={{ patientId: String(patient.id) }} search={{ header: "with", visit: visit.id }}><Printer className="mr-2 h-4 w-4" />Print</Link></Button><WhatsAppDocumentButton patient={documentPatient} setup={setup.data} elementId={elementId} /></div></div>
        <dl className="mt-3 space-y-2 text-sm"><div><dt className="font-medium">Chief Complaints</dt><dd className="whitespace-pre-line break-words text-muted-foreground">{visit.chief_complaints || "—"}</dd></div><div><dt className="font-medium">Interval History</dt><dd className="whitespace-pre-line break-words text-muted-foreground">{visit.interval_history || "—"}</dd></div><div><dt className="font-medium">Diagnosis</dt><dd className="break-words">{visit.primary_diagnosis || "—"}{visit.secondary_diagnosis && ` / ${visit.secondary_diagnosis}`}</dd></div>
        <div><dt className="font-medium">Mental Status Examination</dt><dd>{Object.entries(parseMse(visit.mse_data)).map(([category, values]) => <p key={category} className="break-words text-muted-foreground">{category}: {values.join(", ")}</p>)}</dd></div>
        <div><dt className="font-medium">Medicines</dt><dd>{visitMedicines(visit.prescriptions).map((rx, i) => <p key={i} className="break-words">{[rx.prescription, rx.grammage, rx.dosing_frequency || rx.dosage, rx.meal_timing, rx.duration].filter(Boolean).join(" · ")}</p>)}</dd></div>
        {visit.lab_notes && <div><dt className="font-medium">Lab Notes</dt><dd className="whitespace-pre-line">{visit.lab_notes}</dd></div>}<div><dt className="font-medium">Next Follow-up</dt><dd>{visit.next_followup_date ? formatDisplayDate(visit.next_followup_date) : "Not scheduled"}</dd></div></dl>
        <div className="pdf-staging" aria-hidden="true"><PrintablePatientDocument patient={documentPatient} setup={setup.data} prescriptions={visitDocumentPrescriptions(visit)} labs={visitDocumentLabs(visit)} elementId={elementId} /></div>
      </li>;
    })}</ol>}
  </section>;
}
