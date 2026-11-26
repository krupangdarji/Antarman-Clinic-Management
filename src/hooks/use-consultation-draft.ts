import { useEffect, useRef, useState } from "react";
import { clearConsultationDraft, loadConsultationDraft, saveConsultationDraft, DRAFT_INTERVAL_MS, type ConsultationDraft } from "@/lib/consultation-draft";

export function useConsultationDraft({ userId, patientId, ready, snapshot }: {
  userId: string | undefined;
  patientId: number | undefined;
  ready: boolean;
  snapshot: ConsultationDraft;
}) {
  const [recoverable, setRecoverable] = useState<ConsultationDraft | null>(null);
  const [status, setStatus] = useState("");
  const baseline = useRef("");
  const current = useRef(snapshot);
  const busy = useRef(false);
  const suspended = useRef(true);
  const alive = useRef(true);
  const version = useRef(0);
  useEffect(() => {
    const serialized = JSON.stringify(snapshot);
    if (baseline.current && serialized !== JSON.stringify(current.current) && serialized !== baseline.current) setStatus("Unsaved changes");
    current.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    if (!userId || !ready) return;
    alive.current = true;
    suspended.current = true;
    baseline.current = JSON.stringify(current.current);
    void loadConsultationDraft(userId, patientId).then((draft) => {
      if (!alive.current) return;
      setRecoverable(draft);
      suspended.current = !!draft;
    }).catch(() => { if (alive.current) { setStatus("Offline draft unavailable. Save changes before closing."); suspended.current = false; } });
    const timer = window.setInterval(() => {
      if (busy.current || suspended.current) return;
      const serialized = JSON.stringify(current.current);
      if (serialized === baseline.current) return;
      busy.current = true;
      const generation = version.current;
      void saveConsultationDraft(userId, patientId, current.current).then(() => {
        if (generation !== version.current) clearConsultationDraft(userId, patientId);
        else if (alive.current && serialized === JSON.stringify(current.current)) setStatus("Offline draft saved");
      }).catch(() => { if (alive.current) setStatus("Offline draft unavailable. Save changes before closing."); })
        .finally(() => { busy.current = false; });
    }, DRAFT_INTERVAL_MS);
    return () => { alive.current = false; window.clearInterval(timer); };
  }, [userId, patientId, ready]);

  function discard() {
    if (userId) clearConsultationDraft(userId, patientId);
    version.current += 1;
    setRecoverable(null);
    suspended.current = false;
    setStatus("");
  }
  function restored() { setRecoverable(null); suspended.current = false; setStatus("Unsaved draft restored"); }
  function markSaved(fields: Partial<ConsultationDraft> = current.current) {
    const previous = JSON.parse(baseline.current || "{}") as ConsultationDraft;
    baseline.current = JSON.stringify({ ...previous, ...fields });
    version.current += 1;
    if (userId) clearConsultationDraft(userId, patientId);
    setStatus("");
  }
  return { recoverable, status, discard, restored, markSaved };
}