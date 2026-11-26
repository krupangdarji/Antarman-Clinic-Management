import { AlertTriangle } from "lucide-react";
import { hasClinicalRisk } from "@/lib/psychiatry";

export function PatientRiskAlert({ flag, compact = false }: { flag: string; compact?: boolean }) {
  if (!hasClinicalRisk(flag)) return null;
  return (
    <div role="alert" className={`flex items-center gap-2 border border-destructive bg-destructive/10 text-destructive ${compact ? "mt-2 px-2 py-1 text-xs" : "rounded-md px-4 py-3 text-sm font-semibold"}`}>
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>Clinical risk: {flag}</span>
    </div>
  );
}