import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { sharePrintDocumentToWhatsApp } from "@/lib/share-print-document";

const mocks = vi.hoisted(() => ({ capture: vi.fn(), addImage: vi.fn(), addPage: vi.fn(), output: vi.fn(), toast: vi.fn() }));
vi.mock("html2canvas-pro", () => ({ default: mocks.capture }));
vi.mock("jspdf", () => ({ jsPDF: class {
  addImage = mocks.addImage;
  addPage = mocks.addPage;
  output = mocks.output;
} }));
vi.mock("sonner", () => ({ toast: mocks.toast }));

const patient = { patient_name: "Test Patient", cell_no: "9876543210", visit_date: "2026-11-26", next_followup_date: "2026-12-03" };
const clinic = { page_title: "Test Clinic" };

describe("PDF delivery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '<article id="print4"><p>Prescription</p><button>Print</button></article>';
    Object.defineProperty(document, "fonts", { configurable: true, value: { ready: Promise.resolve() } });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AA==");
    mocks.capture.mockImplementation(async (_element, options) => {
      options.onclone(document);
      return { width: 200, height: 400 };
    });
    mocks.output.mockReturnValue(new Blob(["%PDF-test"], { type: "application/pdf" }));
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:test") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Desktop" });
    Object.defineProperty(navigator, "canShare", { configurable: true, value: vi.fn(() => false) });
    Object.defineProperty(navigator, "share", { configurable: true, value: vi.fn() });
  });
  afterEach(() => vi.restoreAllMocks());

  it("downloads a PDF and opens the patient's WhatsApp link on desktop", async () => {
    const popup = { opener: {}, location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    await sharePrintDocumentToWhatsApp("print4", patient, clinic);
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ name: "Rx_Test_Patient_2026-11-26.pdf", type: "application/pdf" }));
    expect(popup.location.href).toContain("https://wa.me/919876543210?text=");
    expect(popup.opener).toBeNull();
    expect(mocks.toast).toHaveBeenCalledWith("PDF downloaded — attach it in the WhatsApp window", expect.any(Object));
    expect(document.querySelector("#print4 button")).toBeNull();
    expect(mocks.addPage).toHaveBeenCalledTimes(1);
  });

  it("shares the generated PDF through supported mobile native sharing", async () => {
    Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Android" });
    vi.mocked(navigator.canShare).mockReturnValue(true);
    vi.mocked(navigator.share).mockResolvedValue();
    const open = vi.spyOn(window, "open");
    await sharePrintDocumentToWhatsApp("print4", patient, clinic);
    expect(navigator.share).toHaveBeenCalledWith(expect.objectContaining({ files: [expect.objectContaining({ name: "Rx_Test_Patient_2026-11-26.pdf", type: "application/pdf" })] }));
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("does not download or open WhatsApp when the mobile chooser is cancelled", async () => {
    Object.defineProperty(navigator, "userAgent", { configurable: true, value: "iPhone" });
    vi.mocked(navigator.canShare).mockReturnValue(true);
    vi.mocked(navigator.share).mockRejectedValue(new DOMException("Cancelled", "AbortError"));
    await sharePrintDocumentToWhatsApp("print4", patient, clinic);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("rejects invalid phones without generating or exposing a PDF", async () => {
    const open = vi.spyOn(window, "open");
    await expect(sharePrintDocumentToWhatsApp("print4", { ...patient, cell_no: "" }, clinic)).rejects.toThrow();
    expect(mocks.capture).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("closes the reserved WhatsApp window if document generation fails", async () => {
    const popup = { opener: {}, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    mocks.capture.mockRejectedValueOnce(new Error("Capture failed"));
    await expect(sharePrintDocumentToWhatsApp("print4", patient, clinic)).rejects.toThrow("Capture failed");
    expect(popup.close).toHaveBeenCalled();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});