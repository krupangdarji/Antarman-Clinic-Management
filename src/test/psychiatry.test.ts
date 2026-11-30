import { describe, expect, it } from "vitest";
import { DIAGNOSES, FREQUENCIES, RISK_FLAGS, MSE_OPTIONS, normalMse, setMseFinding, hasClinicalRisk, gujaratiDosingInstructions, followupOffset, parseMse } from "@/lib/psychiatry";

describe("Psychiatry consultation rules", () => {
  it("selects the complete normal MSE without retaining abnormal findings", () => {
    expect(normalMse({ Perception: ["Auditory hallucinations"] })).toEqual({
      "Appearance & Behavior": ["Well-groomed", "Cooperative", "Eye contact maintained"], Speech: ["Normal"],
      "Mood & Affect": ["Euthymic"], "Thought Stream/Form/Content": ["Coherent", "Goal-directed"],
      Perception: ["No abnormality elicited"], Cognition: ["Oriented", "Attention intact", "Memory intact"],
      Insight: ["Grade 5"], Judgment: ["Intact"],
    });
  });
  it("preserves patient words and clinical notes when applying the normal preset", () => {
    const text = { "Subjective Mood": ["I feel worried"], "Additional MSE Notes": ["Specific clinical detail"] };
    const preset = normalMse(text);
    expect(preset["Subjective Mood"]).toEqual(["I feel worried"]);
    expect(preset["Additional MSE Notes"]).toEqual(["Specific clinical detail"]);
    expect(parseMse(preset)).toEqual(preset);
  });
  it("allows only one insight grade", () => {
    expect(setMseFinding({ Insight: ["Grade 1"] }, "Insight", "Grade 6", true)["Insight"]).toEqual(["Grade 6"]);
  });
  it("allows only one judgment finding", () => {
    expect(setMseFinding({ Judgment: ["Intact"] }, "Judgment", "Impaired", true)["Judgment"]).toEqual(["Impaired"]);
  });
  it("supports the expanded clinical findings", () => {
    expect(MSE_OPTIONS["Appearance & Behavior"]).toEqual(["Well-groomed", "Dishevelled", "Cooperative", "Uncooperative", "Guarded", "Eye contact maintained", "Reduced eye contact", "Psychomotor retardation", "Psychomotor agitation", "Withdrawn", "Catatonic features", "EPS / Tremors / Akathisia"]);
    expect(MSE_OPTIONS["Speech"]).toEqual(["Normal", "Slow", "Pressured", "Reduced", "Increased latency", "Soft volume", "Loud", "Slurred", "Mute"]);
    expect(MSE_OPTIONS["Mood & Affect"]).toEqual(["Euthymic", "Depressed", "Anxious", "Elevated", "Irritable", "Restricted", "Blunted/Flat", "Labile", "Incongruent"]);
    expect(MSE_OPTIONS["Thought Stream/Form/Content"]).toEqual(["Coherent", "Goal-directed", "Circumstantial", "Tangential", "Flight of ideas", "Loosening of associations", "Thought blocking", "Delusions", "Obsessions", "Preoccupations", "Somatic/Hypochondriacal preoccupations", "Suicidal ideation", "Homicidal ideation"]);
    expect(MSE_OPTIONS["Perception"]).toEqual(["No abnormality elicited", "Auditory hallucinations", "Visual hallucinations", "Tactile/Somatic hallucinations", "Illusions", "Depersonalization/Derealization"]);
    expect(MSE_OPTIONS["Cognition"]).toEqual(["Oriented", "Disoriented", "Attention intact", "Attention impaired", "Memory intact", "Memory impaired", "Abstract thinking intact", "Concrete thinking", "Clinical intelligence average", "Below average"]);
  });
  it("supports 2-1-1 with two morning tablets and one at noon and night", () => {
    expect(FREQUENCIES).toContain("2-1-1");
    expect(gujaratiDosingInstructions("2-1-1", "After Food")).toBe("સવારે ૨ ગોળી જમ્યા પછી, બપોરે ૧ ગોળી જમ્યા પછી, રાત્રે ૧ ગોળી જમ્યા પછી");
  });
  it("supports 0-1-0 with one tablet at noon only", () => {
    expect(FREQUENCIES).toContain("0-1-0");
    expect(gujaratiDosingInstructions("0-1-0", "Before Food")).toBe("બપોરે ૧ ગોળી જમ્યા પહેલાં");
  });
  it("supports 0-0-2 with two tablets at night only", () => {
    expect(FREQUENCIES).toContain("0-0-2");
    expect(gujaratiDosingInstructions("0-0-2", "At Bedtime")).toBe("રાત્રે ૨ ગોળી — સૂવાના સમયે");
  });
  it("supports 1/2-0-0 with half a tablet in the morning only", () => {
    expect(FREQUENCIES).toContain("1/2-0-0");
    expect(gujaratiDosingInstructions("1/2-0-0", "After Food")).toBe("સવારે અડધી ગોળી જમ્યા પછી");
  });
  it("flags every listed risk other than None", () => {
    expect(hasClinicalRisk("None")).toBe(false);
    for (const flag of RISK_FLAGS.slice(1)) expect(hasClinicalRisk(flag)).toBe(true);
  });
  it("includes common ICD-10 and ICD-11 psychiatric diagnoses", () => {
    for (const code of ["F20", "F31", "F32", "F33", "F41", "F42", "F10", "F00-F09", "F70-F79", "6A20", "6B20"]) {
      expect(DIAGNOSES.some((row) => row[1] === code)).toBe(true);
    }
  });
  it("generates Gujarati morning/night instructions for 1-0-1 after food", () => {
    expect(gujaratiDosingInstructions("1-0-1", "After Food")).toBe("સવારે ૧ ગોળી જમ્યા પછી, રાત્રે ૧ ગોળી જમ્યા પછી");
  });
  it("retains the half-tablet bedtime dose without rounding up", () => {
    expect(gujaratiDosingInstructions("0-0-1/2", "At Bedtime")).toBe("રાત્રે અડધી ગોળી — સૂવાના સમયે");
  });
  it("translates before-food timing and SOS without inventing a dosage", () => {
    expect(gujaratiDosingInstructions("1-0-0", "Before Food")).toBe("સવારે ૧ ગોળી જમ્યા પહેલાં");
    expect(gujaratiDosingInstructions("SOS", "")).toBe("જરૂર પડે ત્યારે ડૉક્ટરની સૂચના મુજબ");
    expect(gujaratiDosingInstructions("custom", "After Food")).toBe("");
  });
  it("adds seven days to the visit date", () => { expect(followupOffset("2026-11-26", "7")).toBe("2026-12-03"); });
  it("adds fifteen days to the visit date", () => { expect(followupOffset("2026-11-26", "15")).toBe("2026-12-11"); });
  it("adds one month while clamping month-end dates", () => { expect(followupOffset("2026-01-31", "1m")).toBe("2026-02-28"); });
  it("adds two months while clamping month-end dates", () => { expect(followupOffset("2026-12-31", "2m")).toBe("2027-02-28"); });
  it("reads structured MSE safely without accepting non-array findings", () => {
    expect(parseMse({ Insight: ["Grade 3"] })).toEqual({ Insight: ["Grade 3"] });
    expect(parseMse({ Insight: 3 })).toEqual({});
  });
});