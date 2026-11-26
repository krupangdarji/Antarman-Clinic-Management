import { toast } from "sonner";
import {
  prescriptionFilename,
  whatsappVisitUrl,
  confidentialVisitMessage,
  type SharePatient,
  type ShareClinic,
} from "@/lib/whatsapp-document";

// Imports stay inside the user action: canvas/PDF libraries must not enter SSR.
export async function generatePrintDocumentPdf(elementId: string): Promise<Blob> {
  const element = document.getElementById(elementId);
  if (!element) throw new Error("The prescription document is not ready yet.");
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);
  await document.fonts.ready;
  const avoidBreaks: Array<{ top: number; bottom: number }> = [];
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: false,
    logging: false,
    windowWidth: 1200,
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDocument) => {
      const clone = clonedDocument.getElementById(elementId);
      if (!clone) throw new Error("The prescription document could not be captured.");
      clone.classList.add("pdf-capture");
      clone.querySelectorAll("button, [role=button], .no-print, [data-pdf-hide]").forEach((node) => node.remove());
      const bounds = clone.getBoundingClientRect();
      clone.querySelectorAll("tr, p, li, h2, h3, [data-pdf-keep]").forEach((node) => {
        const rect = node.getBoundingClientRect();
        avoidBreaks.push({ top: (rect.top - bounds.top) * 2, bottom: (rect.bottom - bounds.top) * 2 });
      });
    },
  });
  if (!canvas.width || !canvas.height) throw new Error("The PDF could not be generated.");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const contentWidth = 190;
  const pagePixels = Math.floor(canvas.width * 277 / contentWidth);
  let offset = 0;
  while (offset < canvas.height) {
    let end = Math.min(offset + pagePixels, canvas.height);
    if (end < canvas.height) {
      const crossing = avoidBreaks.filter((rect) => rect.top < end && rect.bottom > end && rect.top > offset);
      if (crossing.length) end = Math.floor(Math.min(...crossing.map((rect) => rect.top)));
    }
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = end - offset;
    const context = slice.getContext("2d");
    if (!context) throw new Error("PDF capture is unavailable in this browser.");
    context.filter = "grayscale(1)";
    context.drawImage(canvas, 0, offset, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
    if (offset) pdf.addPage();
    pdf.addImage(slice.toDataURL("image/png"), "PNG", 10, 10, contentWidth, slice.height * contentWidth / canvas.width);
    offset = end;
  }
  return pdf.output("blob");
}

function downloadPdf(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function isShareCancelled(error: unknown) {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

export async function sharePrintDocumentToWhatsApp(elementId: string, patient: SharePatient, clinicSetup: ShareClinic) {
  // Validate before opening any windows or generating confidential files.
  const url = whatsappVisitUrl(patient, clinicSetup);
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const candidate = new File([""], prescriptionFilename(patient), { type: "application/pdf" });
  let nativeShare = false;
  try { nativeShare = mobile && !!navigator.share && !!navigator.canShare?.({ files: [candidate] }); } catch { /* Use download fallback. */ }
  // Reserve the desktop window during the click, before asynchronous capture.
  const popup = nativeShare ? null : window.open("about:blank", "_blank");
  if (popup) popup.opener = null;
  let file: File;
  try {
    file = new File([await generatePrintDocumentPdf(elementId)], candidate.name, { type: "application/pdf" });
  } catch (error) {
    popup?.close();
    throw error;
  }
  if (nativeShare && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Confidential visit document", text: confidentialVisitMessage(patient, clinicSetup) });
      return;
    } catch (error) {
      if (isShareCancelled(error)) return;
      // PDF generation may consume mobile user activation. A toast action
      // supplies a fresh gesture so the device can show its file-share chooser.
      toast("Your PDF is ready to share", {
        duration: 20_000,
        action: { label: "Share PDF", onClick: () => {
          void navigator.share({ files: [file], title: "Confidential visit document", text: confidentialVisitMessage(patient, clinicSetup) })
            .catch((shareError: unknown) => {
              if (isShareCancelled(shareError)) return;
              downloadPdf(file);
              toast("PDF downloaded — attach it in the WhatsApp window", { action: { label: "Open WhatsApp", onClick: () => { window.open(url, "_blank", "noopener,noreferrer"); } } });
            });
        } },
      });
      return;
    }
  }
  downloadPdf(file);
  toast("PDF downloaded — attach it in the WhatsApp window", {
    duration: 15_000,
    action: { label: "Open WhatsApp", onClick: () => { window.open(url, "_blank", "noopener,noreferrer"); } },
  });
  if (popup) popup.location.href = url;
  else window.open(url, "_blank", "noopener,noreferrer");
}