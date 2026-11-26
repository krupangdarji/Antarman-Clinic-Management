import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Exercise the migration's real date aggregation in SQLite. PostgreSQL staff
// authorization is verified separately against the live database and its RLS.
function countFollowups(dates: Array<string | null>) {
  const migration = readFileSync("drizzle/migrations/0002_patient_followup_dashboard.sql", "utf8");
  const body = migration.split("$$")[1];
  if (!body) throw new Error("Missing follow-up SQL function body");
  const sql = body
    .replace("public.patients", "patients")
    .replace("public.is_clinic_staff(auth.uid())", "1")
    .replaceAll("target_date", ":today");
  const result = execFileSync("python3", ["-c", `
import json, sqlite3, sys
payload = json.load(sys.stdin)
db = sqlite3.connect(':memory:')
db.execute('CREATE TABLE patients (next_followup_date TEXT)')
db.executemany('INSERT INTO patients VALUES (?)', [(d,) for d in payload['dates']])
print(json.dumps(db.execute(payload['sql'], {'today': '2026-11-26'}).fetchone()))
`], { input: JSON.stringify({ dates, sql }), encoding: "utf8" });
  return JSON.parse(result) as [number, number];
}

describe("Follow-up SQL date rules", () => {
  it("counts only today's follow-up dates as due today", () => {
    expect(countFollowups(["2026-11-26", "2026-11-26", "2026-11-27", "2026-11-25", null])[0]).toBe(2);
  });

  it("counts only dates strictly before today as overdue", () => {
    expect(countFollowups(["2026-11-25", "2026-10-01", "2026-11-26", "2026-11-27", null])[1]).toBe(2);
  });

  it("includes all rows beyond the Data API's 1,000-row limit", () => {
    expect(countFollowups(Array.from({ length: 1001 }, () => "2026-11-26"))[0]).toBe(1001);
  });
});