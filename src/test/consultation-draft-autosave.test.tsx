import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useConsultationDraft } from "@/hooks/use-consultation-draft";
import { consultationDraftSchema } from "@/lib/consultation-draft";

const mocks = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn(), clear: vi.fn() }));
vi.mock("@/lib/consultation-draft", async () => ({
  ...await vi.importActual<typeof import("@/lib/consultation-draft")>("@/lib/consultation-draft"),
  loadConsultationDraft: mocks.load, saveConsultationDraft: mocks.save, clearConsultationDraft: mocks.clear,
}));
const baseline = consultationDraftSchema.parse({
  visitDate: "2026-11-26", patientName: "Test", age: "35", gender: "Male", maritalStatus: "Married", cellNo: "", district: "", occupation: "", address: "", primaryDiagnosis: "", secondaryDiagnosis: "", clinicalData: "", informantName: "", informantRelation: "", informantPhone: "", historyReliability: "", nominatedRepresentative: "", mse: {}, riskFlag: "None", nextFollowup: "", newRx: "", newGrammage: "", newDosage: "", newDuration: "", newFrequency: "", newMealTiming: "",
});

describe("Consultation autosave lifecycle", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); mocks.load.mockResolvedValue(null); mocks.save.mockResolvedValue(undefined); });
  afterEach(() => vi.useRealTimers());
  it("saves the latest consultation and prescription inputs every three seconds and clears saved data", async () => {
    const hook = renderHook(({ snapshot }) => useConsultationDraft({ userId: "staff", patientId: 1, ready: true, snapshot }), { initialProps: { snapshot: baseline } });
    await act(async () => {});
    const changed = { ...baseline, clinicalData: "New notes", newRx: "Pending tablet" };
    hook.rerender({ snapshot: changed });
    await act(async () => { await vi.advanceTimersByTimeAsync(2999); });
    expect(mocks.save).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(mocks.save).toHaveBeenCalledWith("staff", 1, changed);
    expect(hook.result.current.status).toBe("Offline draft saved");
    act(() => hook.result.current.markSaved());
    expect(mocks.clear).toHaveBeenCalledWith("staff", 1);
    mocks.save.mockClear();
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(mocks.save).not.toHaveBeenCalled();
    hook.unmount();
  });
  it("retains an unsaved prescription when only consultation notes are saved", async () => {
    const hook = renderHook(({ snapshot }) => useConsultationDraft({ userId: "staff", patientId: 1, ready: true, snapshot }), { initialProps: { snapshot: baseline } });
    await act(async () => {});
    hook.rerender({ snapshot: { ...baseline, clinicalData: "Saved notes", newRx: "Still pending" } });
    act(() => hook.result.current.markSaved({ clinicalData: "Saved notes" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
    expect(mocks.save).toHaveBeenCalledWith("staff", 1, expect.objectContaining({ newRx: "Still pending" }));
    hook.unmount();
  });
});