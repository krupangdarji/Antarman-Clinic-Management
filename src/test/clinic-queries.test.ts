import { describe, expect, it } from "vitest";
import { formatDisplayDate } from "@/lib/clinic-queries";

describe("formatDisplayDate", () => {
  it("formats ISO dates into readable clinic dates", () => {
    expect(formatDisplayDate("2022-04-09")).toBe("09 Apr 2022");
    expect(formatDisplayDate("2020-12-16")).toBe("16 Dec 2020");
  });

  it("returns an em dash for missing dates", () => {
    expect(formatDisplayDate(null)).toBe("—");
    expect(formatDisplayDate(undefined)).toBe("—");
    expect(formatDisplayDate("")).toBe("—");
  });
});