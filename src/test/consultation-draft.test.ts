import { webcrypto } from "node:crypto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearConsultationDraft, consultationDraftKey, consultationDraftSchema, DRAFT_INTERVAL_MS, loadConsultationDraft, saveConsultationDraft } from "@/lib/consultation-draft";

const fields = {
  visitDate: "2026-11-26", patientName: "Private Patient", age: "35", gender: "Male", maritalStatus: "Married", cellNo: "9876543210", district: "", occupation: "", address: "", primaryDiagnosis: "Confidential diagnosis", secondaryDiagnosis: "", clinicalData: "Private notes", informantName: "", informantRelation: "Self", informantPhone: "", historyReliability: "Good", nominatedRepresentative: "", mse: { Insight: ["Grade 3"] }, riskFlag: "None", nextFollowup: "2026-12-03", newRx: "Unsaved medicine", newGrammage: "", newDosage: "", newDuration: "", newFrequency: "1-0-1", newMealTiming: "After Food",
};
const draft = consultationDraftSchema.parse({ ...fields, mse: { ...fields.mse, "Subjective Mood": ["Private patient words"], "Additional MSE Notes": ["Private MSE detail"] } });

describe("Private offline consultation drafts", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("indexedDB", new IDBFactory());
    vi.stubGlobal("crypto", webcrypto);
  });
  it("uses exactly a 3-second autosave interval", () => { expect(DRAFT_INTERVAL_MS).toBe(3000); });
  it("saves and restores consultation, MSE and prescription inputs without plaintext medical data", async () => {
    await saveConsultationDraft("staff-a", 1, draft);
    const stored = localStorage.getItem(consultationDraftKey("staff-a", 1));
    expect(stored).not.toContain("Private Patient");
    expect(stored).not.toContain("Confidential diagnosis");
    expect(stored).not.toContain("Unsaved medicine");
    expect(stored).not.toContain("Private patient words");
    expect(stored).not.toContain("Private MSE detail");
    expect(await loadConsultationDraft("staff-a", 1)).toEqual(draft);
  });
  it("isolates drafts by both staff identity and patient ID", async () => {
    await saveConsultationDraft("staff-a", 1, draft);
    expect(await loadConsultationDraft("staff-b", 1)).toBeNull();
    expect(await loadConsultationDraft("staff-a", 2)).toBeNull();
  });
  it("clears the saved patient's draft without removing other patients' drafts", async () => {
    await saveConsultationDraft("staff-a", 1, draft);
    await saveConsultationDraft("staff-a", 2, draft);
    clearConsultationDraft("staff-a", 1);
    expect(await loadConsultationDraft("staff-a", 1)).toBeNull();
    expect(await loadConsultationDraft("staff-a", 2)).toEqual(draft);
  });
});