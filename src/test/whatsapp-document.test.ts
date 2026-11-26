import { describe, expect, it } from "vitest";
import { confidentialVisitMessage, normalizeIndianPhone, prescriptionFilename, whatsappVisitUrl } from "@/lib/whatsapp-document";

const patient = {
  patient_name: "Test Patient", cell_no: "9876543210", visit_date: "2026-11-26", next_followup_date: "2026-12-03",
  primary_diagnosis: "Confidential diagnosis", secondary_diagnosis: "Private secondary diagnosis", clinical_data: "Private notes",
};
const clinic = { page_title: "Test Clinic" };

describe("WhatsApp prescription privacy and phone rules", () => {
  it("adds 91 to a 10-digit Indian mobile number", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("919876543210");
  });
  it("removes a leading domestic zero", () => {
    expect(normalizeIndianPhone("09876543210")).toBe("919876543210");
  });
  it("normalizes +91 without duplicating the country code", () => {
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("919876543210");
    expect(normalizeIndianPhone("919876543210")).toBe("919876543210");
  });
  it("rejects absent, invalid and foreign recipient numbers before sharing", () => {
    for (const phone of ["", "12345", "+1 212 555 0100", "9876543210junk"]) {
      expect(() => normalizeIndianPhone(phone)).toThrow();
    }
  });
  it("includes clinic and visit/follow-up dates without any clinical details in plain text", () => {
    const message = confidentialVisitMessage(patient, clinic);
    expect(message).toContain("Test Clinic");
    expect(message).toContain("26 Nov 2026");
    expect(message).toContain("03 Dec 2026");
    expect(message).not.toContain(patient.primary_diagnosis);
    expect(message).not.toContain(patient.secondary_diagnosis);
    expect(message).not.toContain(patient.clinical_data);
    expect(new URL(whatsappVisitUrl(patient, clinic)).pathname).toBe("/919876543210");
  });
  it("does not invent an unscheduled follow-up date", () => {
    expect(confidentialVisitMessage({ ...patient, next_followup_date: null }, clinic)).toContain("not yet scheduled");
  });
  it("uses the requested Rx patient/date filename and sanitizes unsafe characters", () => {
    expect(prescriptionFilename(patient)).toBe("Rx_Test_Patient_2026-11-26.pdf");
    expect(prescriptionFilename({ ...patient, patient_name: "Test/Patient:*" })).toBe("Rx_Test_Patient__2026-11-26.pdf");
  });
});