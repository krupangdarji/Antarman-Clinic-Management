import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, Trash2, Plus, Printer, FileText, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchLookupOptions,
  type LabRow,
  type PatientRow,
  type PrescriptionRow,
} from "@/lib/clinic-queries";

export function PatientEditor({ patientId }: { patientId?: number }) {
  const isEdit = typeof patientId === "number";
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [visitDate, setVisitDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("Male");
  const [maritalStatus, setMaritalStatus] = useState("Married");
  const [cellNo, setCellNo] = useState("");
  const [district, setDistrict] = useState("");
  const [occupation, setOccupation] = useState("");
  const [address, setAddress] = useState("");
  const [primaryDiagnosis, setPrimaryDiagnosis] = useState("");
  const [secondaryDiagnosis, setSecondaryDiagnosis] = useState("");
  const [clinicalData, setClinicalData] = useState("");
  const [saving, setSaving] = useState(false);

  // New Lab row inputs
  const [newLab, setNewLab] = useState("");
  const [newLabResult, setNewLabResult] = useState("");
  const [addingLab, setAddingLab] = useState(false);

  // New Prescription row inputs
  const [newRx, setNewRx] = useState("");
  const [newGrammage, setNewGrammage] = useState("");
  const [newDosage, setNewDosage] = useState("");
  const [newDuration, setNewDuration] = useState("");
  const [addingRx, setAddingRx] = useState(false);

  const { data: lookups } = useQuery({
    queryKey: ["patient-lookups"],
    queryFn: fetchLookupOptions,
  });

  const { data: patient, isLoading: loadingPatient } = useQuery({
    queryKey: ["patient", patientId],
    enabled: isEdit,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("patients")
        .select("*")
        .eq("id", patientId!)
        .maybeSingle();
      if (error) throw error;
      return data as PatientRow | null;
    },
  });

  const { data: labs = [] } = useQuery({
    queryKey: ["patient-labs", patientId],
    enabled: isEdit,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("labs")
        .select("*")
        .eq("patient_id", patientId!)
        .order("lab", { ascending: true });
      if (error) throw error;
      return data as LabRow[];
    },
  });

  const { data: prescriptions = [] } = useQuery({
    queryKey: ["patient-prescriptions", patientId],
    enabled: isEdit,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("*")
        .eq("patient_id", patientId!)
        .order("prescription", { ascending: true });
      if (error) throw error;
      return data as PrescriptionRow[];
    },
  });

  useEffect(() => {
    if (!patient) return;
    setVisitDate(patient.visit_date);
    setPatientName(patient.patient_name);
    setAge(patient.age != null ? String(patient.age) : "");
    setGender(patient.gender || "Male");
    setMaritalStatus(patient.marital_status || "Married");
    setCellNo(patient.cell_no);
    setDistrict(patient.district);
    setOccupation(patient.occupation);
    setAddress(patient.address);
    setPrimaryDiagnosis(patient.primary_diagnosis);
    setSecondaryDiagnosis(patient.secondary_diagnosis);
    setClinicalData(patient.clinical_data);
  }, [patient]);

  async function handleSavePatient(e: FormEvent) {
    e.preventDefault();
    const cleanName = patientName.trim();
    if (!cleanName) {
      toast.error("Patient name is required.");
      return;
    }
    let parsedAge: number | null = null;
    if (age.trim() !== "") {
      const num = Number(age);
      if (!Number.isFinite(num) || num < 0 || num > 150) {
        toast.error("Age must be between 0 and 150.");
        return;
      }
      parsedAge = num;
    }

    setSaving(true);
    const payload = {
      visit_date: visitDate || new Date().toISOString().slice(0, 10),
      patient_name: cleanName,
      age: parsedAge,
      gender,
      marital_status: maritalStatus,
      cell_no: cellNo.trim(),
      district: district.trim(),
      occupation: occupation.trim(),
      address: address.trim(),
      primary_diagnosis: primaryDiagnosis.trim(),
      secondary_diagnosis: secondaryDiagnosis.trim(),
      clinical_data: clinicalData.trim(),
    };

    if (isEdit) {
      const { error } = await supabase.from("patients").update(payload).eq("id", patientId!);
      setSaving(false);
      if (error) {
        toast.error("Could not update patient: " + error.message);
        return;
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patient", patientId] }),
        queryClient.invalidateQueries({ queryKey: ["patients-list"] }),
        queryClient.invalidateQueries({ queryKey: ["patient-lookups"] }),
      ]);
      toast.success("Patient record updated.");
    } else {
      const { data, error } = await supabase.from("patients").insert(payload).select("id").single();
      setSaving(false);
      if (error) {
        toast.error("Could not create patient: " + error.message);
        return;
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["patients-list"] }),
        queryClient.invalidateQueries({ queryKey: ["patient-lookups"] }),
        queryClient.invalidateQueries({ queryKey: ["district-summary"] }),
      ]);
      toast.success(`Patient #${data.id} created.`);
      void navigate({ to: "/patients/$patientId", params: { patientId: String(data.id) } });
    }
  }

  async function handleDeletePatient() {
    if (!isEdit) return;
    if (!window.confirm(`Delete patient #${patientId} (${patientName}) and all their labs & prescriptions?`)) {
      return;
    }
    const { error } = await supabase.from("patients").delete().eq("id", patientId!);
    if (error) {
      toast.error("Could not delete patient: " + error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["patients-list"] });
    toast.success("Patient deleted.");
    void navigate({ to: "/patients" });
  }

  async function handleAddLab(e: FormEvent) {
    e.preventDefault();
    if (!isEdit) return;
    const labName = newLab.trim();
    if (!labName) {
      toast.error("Enter a lab test name.");
      return;
    }
    setAddingLab(true);
    const { error } = await supabase.from("labs").insert({
      patient_id: patientId!,
      lab: labName,
      result: newLabResult.trim(),
    });
    setAddingLab(false);
    if (error) {
      toast.error(error.code === "23505" ? "That lab test is already listed." : error.message);
      return;
    }
    setNewLab("");
    setNewLabResult("");
    await queryClient.invalidateQueries({ queryKey: ["patient-labs", patientId] });
    toast.success("Lab test added.");
  }

  async function handleUpdateLabResult(labId: string, result: string) {
    const { error } = await supabase.from("labs").update({ result }).eq("id", labId);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["patient-labs", patientId] });
  }

  async function handleDeleteLab(labId: string) {
    const { error } = await supabase.from("labs").delete().eq("id", labId);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["patient-labs", patientId] });
  }

  async function handleAddPrescription(e: FormEvent) {
    e.preventDefault();
    if (!isEdit) return;
    const medName = newRx.trim();
    if (!medName) {
      toast.error("Enter a medicine / prescription name.");
      return;
    }
    setAddingRx(true);
    const { error } = await supabase.from("prescriptions").insert({
      patient_id: patientId!,
      prescription: medName,
      grammage: newGrammage.trim(),
      dosage: newDosage.trim(),
      duration: newDuration.trim(),
    });
    setAddingRx(false);
    if (error) {
      toast.error(error.code === "23505" ? "That medicine is already listed." : error.message);
      return;
    }
    setNewRx("");
    setNewGrammage("");
    setNewDosage("");
    setNewDuration("");
    await queryClient.invalidateQueries({ queryKey: ["patient-prescriptions", patientId] });
    toast.success("Prescription added.");
  }

  async function handleDeletePrescription(rxId: string) {
    const { error } = await supabase.from("prescriptions").delete().eq("id", rxId);
    if (error) {
      toast.error(error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["patient-prescriptions", patientId] });
  }

  if (isEdit && loadingPatient) {
    return <p className="text-sm text-muted-foreground">Loading patient record…</p>;
  }

  if (isEdit && !patient) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">Patient #{patientId} was not found.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/patients">Back to Patients</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/patients">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            All Patients
          </Link>
        </Button>
        {isEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link
                to="/patients/$patientId/print"
                params={{ patientId: String(patientId) }}
                search={{ header: "with" }}
              >
                <Printer className="mr-1.5 h-4 w-4" />
                Print With Header
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link
                to="/patients/$patientId/print"
                params={{ patientId: String(patientId) }}
                search={{ header: "without" }}
              >
                <FileText className="mr-1.5 h-4 w-4" />
                Print Without Title
              </Link>
            </Button>
            <Button type="button" variant="destructive" size="sm" onClick={handleDeletePatient}>
              <Trash2 className="mr-1.5 h-4 w-4" />
              Delete
            </Button>
          </div>
        )}
      </div>

      {/* Main Patient Form */}
      <form onSubmit={handleSavePatient} className="rounded-lg border bg-card p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="visit-date">Visit Date</Label>
            <Input
              id="visit-date"
              type="date"
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="patient-name">Patient Name</Label>
            <Input
              id="patient-name"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              maxLength={50}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="age">Age (years)</Label>
            <Input
              id="age"
              type="number"
              min={0}
              max={150}
              step="0.5"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Gender</Label>
            <Select value={gender} onValueChange={setGender}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Male">Male</SelectItem>
                <SelectItem value="Female">Female</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Marital Status</Label>
            <Select value={maritalStatus} onValueChange={setMaritalStatus}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Married">Married</SelectItem>
                <SelectItem value="Un-Married">Un-Married</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cell-no">Cell No</Label>
            <Input
              id="cell-no"
              value={cellNo}
              onChange={(e) => setCellNo(e.target.value)}
              maxLength={15}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="district">District</Label>
            <Input
              id="district"
              list="district-options"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              maxLength={30}
            />
            <datalist id="district-options">
              {(lookups?.districts ?? []).map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="occupation">Occupation</Label>
            <Input
              id="occupation"
              list="occupation-options"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              maxLength={100}
            />
            <datalist id="occupation-options">
              {(lookups?.occupations ?? []).map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={255}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="primary-dx">Primary Diagnosis</Label>
            <Input
              id="primary-dx"
              value={primaryDiagnosis}
              onChange={(e) => setPrimaryDiagnosis(e.target.value)}
              maxLength={255}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="secondary-dx">Secondary Diagnosis</Label>
            <Input
              id="secondary-dx"
              value={secondaryDiagnosis}
              onChange={(e) => setSecondaryDiagnosis(e.target.value)}
              maxLength={255}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="clinical-data">Clinical Data & Notes</Label>
          <Textarea
            id="clinical-data"
            rows={4}
            value={clinicalData}
            onChange={(e) => setClinicalData(e.target.value)}
            placeholder="History, examination findings, and clinical observations…"
          />
        </div>

        <div className="flex justify-end border-t pt-4">
          <Button type="submit" disabled={saving}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Saving…" : isEdit ? "Save Changes" : "Create Patient"}
          </Button>
        </div>
      </form>

      {/* Subforms (Labs & Prescriptions) */}
      {isEdit ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Labs Subform */}
          <section className="rounded-lg border bg-card p-5 lg:col-span-5 space-y-4">
            <h2 className="font-serif text-lg font-semibold text-foreground">
              Labs ({labs.length})
            </h2>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Lab Test</th>
                    <th className="px-3 py-2 font-medium">Result</th>
                    <th className="w-10 px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {labs.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-4 text-center text-xs text-muted-foreground">
                        No labs recorded for this patient.
                      </td>
                    </tr>
                  ) : (
                    labs.map((row) => (
                      <tr key={row.id}>
                        <td className="px-3 py-2 font-medium">{row.lab}</td>
                        <td className="px-3 py-1.5">
                          <Input
                            defaultValue={row.result}
                            placeholder="Enter result…"
                            className="h-8 text-xs"
                            onBlur={(e) => {
                              if (e.target.value.trim() !== row.result) {
                                void handleUpdateLabResult(row.id, e.target.value.trim());
                              }
                            }}
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${row.lab}`}
                            onClick={() => void handleDeleteLab(row.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleAddLab} className="grid gap-2 sm:grid-cols-5">
              <Input
                value={newLab}
                onChange={(e) => setNewLab(e.target.value)}
                placeholder="Lab (e.g. CBC)"
                className="sm:col-span-2"
                maxLength={60}
              />
              <Input
                value={newLabResult}
                onChange={(e) => setNewLabResult(e.target.value)}
                placeholder="Result (optional)"
                className="sm:col-span-2"
                maxLength={100}
              />
              <Button type="submit" size="sm" disabled={addingLab} className="w-full">
                <Plus className="mr-1 h-4 w-4" />
                Add
              </Button>
            </form>
          </section>

          {/* Prescription Subform */}
          <section className="rounded-lg border bg-card p-5 lg:col-span-7 space-y-4">
            <h2 className="font-serif text-lg font-semibold text-foreground">
              Prescription ({prescriptions.length})
            </h2>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Medicine</th>
                    <th className="px-3 py-2 font-medium">Grammage</th>
                    <th className="px-3 py-2 font-medium">Dosage</th>
                    <th className="px-3 py-2 font-medium">Duration</th>
                    <th className="w-10 px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {prescriptions.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-4 text-center text-xs text-muted-foreground">
                        No prescriptions recorded for this patient.
                      </td>
                    </tr>
                  ) : (
                    prescriptions.map((rx) => (
                      <tr key={rx.id}>
                        <td className="px-3 py-2 font-medium">{rx.prescription}</td>
                        <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                          {rx.grammage || "—"}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">{rx.dosage || "—"}</td>
                        <td className="px-3 py-2 text-muted-foreground">{rx.duration || "—"}</td>
                        <td className="px-2 py-1.5 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            aria-label={`Remove ${rx.prescription}`}
                            onClick={() => void handleDeletePrescription(rx.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleAddPrescription} className="grid gap-2 sm:grid-cols-12">
              <Input
                value={newRx}
                onChange={(e) => setNewRx(e.target.value)}
                placeholder="Medicine (e.g. Tab Berica)"
                className="sm:col-span-4"
                maxLength={60}
              />
              <Input
                value={newGrammage}
                onChange={(e) => setNewGrammage(e.target.value)}
                placeholder="90 mg"
                className="sm:col-span-2"
                maxLength={10}
              />
              <Input
                value={newDosage}
                onChange={(e) => setNewDosage(e.target.value)}
                placeholder="twice daily"
                className="sm:col-span-3"
                maxLength={25}
              />
              <Input
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                placeholder="10 days"
                className="sm:col-span-2"
                maxLength={20}
              />
              <Button type="submit" size="sm" disabled={addingRx} className="sm:col-span-1 w-full">
                <Plus className="h-4 w-4" />
              </Button>
            </form>
          </section>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Save the patient record first to add lab investigations and prescriptions.
        </p>
      )}
    </div>
  );
}