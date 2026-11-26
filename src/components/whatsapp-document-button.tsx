import { useState } from "react";
import { LoaderCircle, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sharePrintDocumentToWhatsApp } from "@/lib/share-print-document";
import type { ClinicSetupRow, PatientRow } from "@/lib/clinic-queries";

export function WhatsAppDocumentButton({ patient, setup, elementId, ready = true, iconOnly = false }: {
  patient: PatientRow;
  setup: ClinicSetupRow | null | undefined;
  elementId: string;
  ready?: boolean;
  iconOnly?: boolean;
}) {
  const [sharing, setSharing] = useState(false);
  const label = iconOnly ? `Send to WhatsApp for ${patient.patient_name}` : "Send to WhatsApp";
  return (
    <Button
      type="button"
      variant={iconOnly ? "ghost" : "whatsapp"}
      size={iconOnly ? "icon" : "sm"}
      className={iconOnly ? "text-whatsapp" : undefined}
      disabled={sharing || !ready || !setup}
      aria-label={label}
      title={!ready ? "Loading prescription document…" : label}
      onClick={async () => {
        if (!setup || sharing) return;
        setSharing(true);
        try { await sharePrintDocumentToWhatsApp(elementId, patient, setup); }
        catch (error) { toast.error(error instanceof Error ? error.message : "Unable to share this prescription. Please try again."); }
        finally { setSharing(false); }
      }}
    >
      {sharing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
      {!iconOnly && (sharing ? "Preparing PDF…" : "Send to WhatsApp")}
    </Button>
  );
}