import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: mocks.getSession }, rpc: mocks.rpc, from: mocks.from },
}));

import { fetchClinicBranding, fetchClinicSetup } from "@/lib/clinic-queries";

describe("Clinic settings access", () => {
  beforeEach(() => vi.resetAllMocks());

  it("does not read full settings for signed-out visitors", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    expect(await fetchClinicSetup()).toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("does not read full settings for signed-in non-staff", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "non-staff" } } }, error: null });
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    expect(await fetchClinicSetup()).toBeNull();
    expect(mocks.rpc).toHaveBeenCalledWith("is_clinic_staff", { _user_id: "non-staff" });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("reads the main clinic settings after the database confirms staff access", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "staff" } } }, error: null });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    const row = { id: 1, page_title: "Clinic" };
    const maybeSingle = vi.fn().mockResolvedValue({ data: row, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });
    expect(await fetchClinicSetup()).toEqual(row);
    expect(mocks.from).toHaveBeenCalledWith("clinic_setup");
    expect(eq).toHaveBeenCalledWith("id", 1);
  });

  it("uses the limited branding lookup without reading full settings", async () => {
    const branding = { page_title: "Clinic", page_subtitle: "Doctor", logo_url: "", address: "", appointment_no: "" };
    mocks.rpc.mockResolvedValue({ data: [branding], error: null });
    expect(await fetchClinicBranding()).toEqual(branding);
    expect(mocks.rpc).toHaveBeenCalledWith("get_clinic_branding");
    expect(mocks.from).not.toHaveBeenCalled();
  });
});