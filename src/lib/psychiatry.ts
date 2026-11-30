import { z } from "zod";

export const INFORMANT_RELATIONS = ["Spouse", "Parent", "Child", "Sibling", "Other Relative", "Self"] as const;
export const HISTORY_RELIABILITY = ["Good", "Fair", "Poor"] as const;
export const RISK_FLAGS = ["None", "Suicidal Ideation", "Self-Harm", "Aggression/Violence", "Catatonia"] as const;
export const FREQUENCIES = ["1-0-0", "0-0-1", "1-0-1", "1-1-1", "0-0-1/2", "2-1-1", "0-1-0", "0-0-2", "1/2-0-0", "SOS"] as const;
export const MEAL_TIMINGS = ["Before Food", "After Food", "At Bedtime"] as const;
export const MSE_OPTIONS: Record<string, readonly string[]> = {
  "Appearance & Behavior": ["Well-groomed", "Dishevelled", "Cooperative", "Uncooperative", "Guarded", "Eye contact maintained", "Reduced eye contact", "Psychomotor retardation", "Psychomotor agitation", "Withdrawn", "Catatonic features", "EPS / Tremors / Akathisia"],
  "Speech": ["Normal", "Slow", "Pressured", "Reduced", "Increased latency", "Soft volume", "Loud", "Slurred", "Mute"],
  "Mood & Affect": ["Euthymic", "Depressed", "Anxious", "Elevated", "Irritable", "Restricted", "Blunted/Flat", "Labile", "Incongruent"],
  "Thought Stream/Form/Content": ["Coherent", "Goal-directed", "Circumstantial", "Tangential", "Flight of ideas", "Loosening of associations", "Thought blocking", "Delusions", "Obsessions", "Preoccupations", "Somatic/Hypochondriacal preoccupations", "Suicidal ideation", "Homicidal ideation"],
  "Perception": ["No abnormality elicited", "Auditory hallucinations", "Visual hallucinations", "Tactile/Somatic hallucinations", "Illusions", "Depersonalization/Derealization"],
  "Cognition": ["Oriented", "Disoriented", "Attention intact", "Attention impaired", "Memory intact", "Memory impaired", "Abstract thinking intact", "Concrete thinking", "Clinical intelligence average", "Below average"],
  "Insight": ["Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6"],
  "Judgment": ["Intact", "Partially impaired", "Impaired"],
};
export const mseSchema = z.record(z.string(), z.array(z.string()));
export type MentalStatusExam = z.infer<typeof mseSchema>;
export const INSIGHT_DESCRIPTIONS: Record<string, string> = {
  "Grade 1": "Complete denial of illness",
  "Grade 2": "Slight awareness of illness and need for help, but denying it at the same time",
  "Grade 3": "Aware of illness but attributing it to external factors",
  "Grade 4": "Aware that illness is due to something unknown within oneself",
  "Grade 5": "Intellectual insight: recognizes illness and need for treatment",
  "Grade 6": "True emotional insight: understanding leads to changes in behavior",
};
export function normalMse(value: MentalStatusExam = {}): MentalStatusExam {
  return {
    "Appearance & Behavior": ["Well-groomed", "Cooperative", "Eye contact maintained"],
    Speech: ["Normal"], "Mood & Affect": ["Euthymic"],
    "Thought Stream/Form/Content": ["Coherent", "Goal-directed"],
    Perception: ["No abnormality elicited"],
    Cognition: ["Oriented", "Attention intact", "Memory intact"],
    Insight: ["Grade 5"], Judgment: ["Intact"],
    ...(value["Subjective Mood"] ? { "Subjective Mood": [...value["Subjective Mood"]] } : {}),
    ...(value["Additional MSE Notes"] ? { "Additional MSE Notes": [...value["Additional MSE Notes"]] } : {}),
  };
}
export function setMseFinding(value: MentalStatusExam, category: string, option: string, checked: boolean): MentalStatusExam {
  const selected = value[category] ?? [];
  return { ...value, [category]: checked
    ? category === "Insight" || category === "Judgment" ? [option] : [...new Set([...selected, option])]
    : selected.filter((item) => item !== option) };
}
export function parseMse(value: unknown): MentalStatusExam {
  const result = mseSchema.safeParse(value);
  return result.success ? result.data : {};
}
export function hasClinicalRisk(flag: string): boolean {
  return flag !== "None" && RISK_FLAGS.some((value) => value === flag);
}

export const DIAGNOSES = [
  ["ICD-10", "F20", "Schizophrenia"], ["ICD-10", "F31", "Bipolar affective disorder"],
  ["ICD-10", "F32", "Depressive episode"], ["ICD-10", "F33", "Recurrent depressive disorder"],
  ["ICD-10", "F41", "Other anxiety disorders"], ["ICD-10", "F42", "Obsessive-compulsive disorder"],
  ["ICD-10", "F10", "Mental and behavioural disorders due to alcohol use"],
  ["ICD-10", "F00-F09", "Organic mental disorders, including dementia"],
  ["ICD-10", "F70-F79", "Intellectual disability"],
  ["ICD-11", "6A20", "Schizophrenia"], ["ICD-11", "6A60", "Bipolar type I disorder"],
  ["ICD-11", "6A61", "Bipolar type II disorder"], ["ICD-11", "6A70", "Single episode depressive disorder"],
  ["ICD-11", "6A71", "Recurrent depressive disorder"], ["ICD-11", "6B00", "Generalised anxiety disorder"],
  ["ICD-11", "6B20", "Obsessive-compulsive disorder"], ["ICD-11", "6C40", "Disorders due to use of alcohol"],
  ["ICD-11", "6D80", "Dementia due to Alzheimer disease"], ["ICD-11", "6A00", "Disorders of intellectual development"],
] as const;

export function gujaratiDosingInstructions(frequency: string, timing: string): string {
  const meal = timing === "Before Food" ? " જમ્યા પહેલાં" : timing === "After Food" ? " જમ્યા પછી" : "";
  if (frequency === "SOS") return `જરૂર પડે ત્યારે ડૉક્ટરની સૂચના મુજબ${meal}`;
  const schedule: Record<string, string[]> = {
    "1-0-0": ["સવારે ૧ ગોળી"], "0-0-1": ["રાત્રે ૧ ગોળી"],
    "1-0-1": ["સવારે ૧ ગોળી", "રાત્રે ૧ ગોળી"],
    "1-1-1": ["સવારે ૧ ગોળી", "બપોરે ૧ ગોળી", "રાત્રે ૧ ગોળી"],
    "0-0-1/2": ["રાત્રે અડધી ગોળી"],
    "2-1-1": ["સવારે ૨ ગોળી", "બપોરે ૧ ગોળી", "રાત્રે ૧ ગોળી"],
    "0-1-0": ["બપોરે ૧ ગોળી"],
    "0-0-2": ["રાત્રે ૨ ગોળી"],
    "1/2-0-0": ["સવારે અડધી ગોળી"],
  };
  const doses = schedule[frequency];
  if (!doses) return "";
  return doses.map((dose) => dose + meal).join(", ") + (timing === "At Bedtime" ? " — સૂવાના સમયે" : "");
}

export function followupOffset(base: string, offset: "7" | "15" | "1m" | "2m"): string {
  const [year, month, day] = base.split("-").map(Number);
  if (!year || !month || !day) throw new Error("Choose a valid visit date first.");
  const date = new Date(year, month - 1, day, 12);
  if (offset.endsWith("m")) {
    date.setDate(1);
    date.setMonth(date.getMonth() + (offset === "1m" ? 1 : 2));
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(day, lastDay));
  } else date.setDate(date.getDate() + Number(offset));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}