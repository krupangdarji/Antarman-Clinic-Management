import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, Download, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { fetchClinicSetup, formatDisplayDate } from "@/lib/clinic-queries";
import { localDateKey } from "@/lib/dashboard";
import { whatsappVisitUrl } from "@/lib/whatsapp-document";
import { PatientRiskAlert } from "@/components/patient-risk-alert";

export function TodayFollowupsButton() {
  const { user, isStaff } = useAuth();
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState("");
  const setupQuery = useQuery({ queryKey: ["clinic-setup", user?.id, isStaff], queryFn: fetchClinicSetup });
  const query = useQuery({
    queryKey: ["today-followups", user?.id, today],
    enabled: open && isStaff && !!today,
    queryFn: async () => {
      const rows: Array<{ id: number; patient_name: string; cell_no: string; visit_date: string; next_followup_date: string | null; risk_flag: string }> = [];
      for (let from = 0; ; from += 500) {
        const { data, error } = await supabase.from("patients")
          .select("id, patient_name, cell_no, visit_date, next_followup_date, risk_flag")
          .eq("next_followup_date", today).order("id").range(from, from + 499);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 500) break;
      }
      return rows;
    },
  });
  function exportList() {
    const escape = (text: string) => `"${text.replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`;
    const lines = ["Patient ID,Patient Name,Phone,Follow-up Date", ...(query.data ?? []).map((row) => [String(row.id), row.patient_name, row.cell_no, row.next_followup_date ?? ""].map(escape).join(","))];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `Followups_${today}.csv`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    toast.success("Confidential follow-up list exported.");
  }
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => { setToday(localDateKey()); setOpen(true); }}><Bell className="h-4 w-4" />Today’s Follow-ups</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Follow-ups — {formatDisplayDate(today)}</DialogTitle></DialogHeader>
          <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{query.data?.length ?? 0} patients</span><Button type="button" variant="outline" size="sm" disabled={!query.isSuccess || !query.data.length} onClick={exportList}><Download className="h-4 w-4" />Export CSV</Button></div>
          <div className="max-h-[60vh] overflow-auto">
            {query.isPending ? <p role="status" className="py-6 text-sm">Loading follow-ups…</p> : query.isError ? <div role="alert" className="py-6 text-destructive">Unable to load follow-ups. <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry</Button></div> : !query.data.length ? <p className="py-6 text-sm text-muted-foreground">No follow-ups due today.</p> : (
              <ul className="divide-y">{query.data.map((patient) => <li key={patient.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><div className="text-sm font-medium">{patient.patient_name}</div><div className="text-xs text-muted-foreground">{patient.cell_no || "No phone recorded"}</div><PatientRiskAlert flag={patient.risk_flag} compact /></div><Button type="button" variant="whatsapp" size="sm" disabled={!setupQuery.data} onClick={() => {
                const clinic = setupQuery.data;
                if (!clinic) return;
                try {
                  const url = whatsappVisitUrl(patient, clinic);
                  const message = `Hello, this is ${clinic.page_title || "MediTrack Clinic"}. This is a private reminder of your follow-up appointment on ${formatDisplayDate(patient.next_followup_date)}. Please contact the clinic if you need to reschedule. Thank you.`;
                  const target = new URL(url); target.searchParams.set("text", message);
                  window.open(target.href, "_blank", "noopener,noreferrer");
                } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to open WhatsApp."); }
              }}><MessageCircle className="h-4 w-4" />WhatsApp Reminder</Button></li>)}</ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}