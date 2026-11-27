import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer, RotateCcw } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ClinicShell } from "@/components/clinic-shell";
import { TodayFollowupsButton } from "@/components/today-followups-button";
import { PatientRiskAlert } from "@/components/patient-risk-alert";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import {
  MONTH_NAMES,
  fetchClinicSetup,
  fetchDistrictSummary,
  fetchLookupOptions,
  fetchMonthSummary,
  fetchPatientsByDate,
  formatDisplayDate,
  type PatientRow,
} from "@/lib/clinic-queries";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports & Summaries — અંતરમન ક્લિનિક | Antarman Clinic" },
      {
        name: "description",
        content: "District-wise summary, month-wise summary, patients by date, and printable patient list.",
      },
      { property: "og:title", content: "Reports & Summaries — અંતરમન ક્લિનિક | Antarman Clinic" },
      {
        property: "og:description",
        content: "District-wise summary, month-wise summary, patients by date, and printable patient list.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const { user, isStaff } = useAuth();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [districtFilter, setDistrictFilter] = useState("all");

  const { data: setup } = useQuery({
    queryKey: ["clinic-setup", user?.id, isStaff],
    queryFn: fetchClinicSetup,
  });

  const { data: lookups } = useQuery({
    queryKey: ["patient-lookups"],
    queryFn: fetchLookupOptions,
    enabled: isStaff,
  });

  const { data: districtRows = [], isLoading: loadingDistrict } = useQuery({
    queryKey: ["district-summary"],
    queryFn: fetchDistrictSummary,
    enabled: isStaff,
  });

  const { data: monthRows = [], isLoading: loadingMonth } = useQuery({
    queryKey: ["month-summary"],
    queryFn: fetchMonthSummary,
    enabled: isStaff,
  });

  const { data: dateRows = [], isLoading: loadingDates } = useQuery({
    queryKey: ["patients-by-date", startDate, endDate],
    queryFn: () => fetchPatientsByDate(startDate || undefined, endDate || undefined),
    enabled: isStaff,
  });

  const { data: patientRoster, isLoading: loadingRoster } = useQuery({
    queryKey: ["report-patient-roster", startDate, endDate, districtFilter],
    enabled: isStaff,
    queryFn: async () => {
      let query = supabase
        .from("patients")
        .select("*", { count: "exact" })
        .order("visit_date", { ascending: false })
        .order("id", { ascending: false })
        .range(0, 499);
      if (startDate) query = query.gte("visit_date", startDate);
      if (endDate) query = query.lte("visit_date", endDate);
      if (districtFilter !== "all") query = query.eq("district", districtFilter);
      const { data, error, count } = await query;
      if (error) throw error;
      return { rows: (data ?? []) as PatientRow[], total: count ?? 0 };
    },
  });

  const districtTotals = districtRows.reduce(
    (acc, r) => ({
      male: acc.male + r.male_count,
      female: acc.female + r.female_count,
      total: acc.total + r.total_count,
    }),
    { male: 0, female: 0, total: 0 },
  );

  const monthTotals = monthRows.reduce(
    (acc, r) => ({
      male: acc.male + r.male_count,
      female: acc.female + r.female_count,
      total: acc.total + r.total_count,
    }),
    { male: 0, female: 0, total: 0 },
  );

  const monthChartData = [...monthRows]
    .reverse()
    .slice(-18)
    .map((r) => ({
      label: `${MONTH_NAMES[r.visit_month - 1]?.slice(0, 3) ?? r.visit_month} ${String(r.visit_year).slice(-2)}`,
      Male: r.male_count,
      Female: r.female_count,
    }));

  return (
    <ClinicShell
      title="Reports & Summaries"
      subtitle="Clinic summaries and printable rosters migrated from Antarman Clinic."
      actions={
        <>
        <TodayFollowupsButton />
        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="mr-1.5 h-4 w-4" />
          Print Active Report
        </Button>
        </>
      }
    >
      {/* Print-only clinic header */}
      <div className="hidden print:block border-b pb-3 mb-4">
        <h2 className="font-serif text-xl font-bold">{setup?.page_title || "અંતરમન ક્લિનિક | Antarman Clinic"}</h2>
        {setup?.address && <p className="text-xs text-muted-foreground">{setup.address}</p>}
      </div>

      <Tabs defaultValue="district" className="space-y-6">
        <TabsList className="no-print flex h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="district">District-Wise Summary</TabsTrigger>
          <TabsTrigger value="month">Month-Wise Summary</TabsTrigger>
          <TabsTrigger value="by-date">Patients by Date</TabsTrigger>
          <TabsTrigger value="list">List of Patients</TabsTrigger>
        </TabsList>

        {/* 1. District-Wise Summary */}
        <TabsContent value="district" className="space-y-6">
          <div className="rounded-lg border bg-card p-5 no-print">
            <h3 className="mb-4 text-sm font-semibold text-foreground">
              Patients by District & Gender
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="district" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="male_count" name="Male" fill="var(--color-chart-1)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="female_count" name="Female" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">District</th>
                  <th className="px-4 py-3 text-right font-medium">Male</th>
                  <th className="px-4 py-3 text-right font-medium">Female</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingDistrict ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                      Loading summary…
                    </td>
                  </tr>
                ) : (
                  districtRows.map((r) => (
                    <tr key={r.district}>
                      <td className="px-4 py-2.5 font-medium">{r.district}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{r.male_count}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{r.female_count}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        {r.total_count}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-semibold">
                <tr>
                  <td className="px-4 py-2.5">Grand Total</td>
                  <td className="px-4 py-2.5 text-right font-mono">{districtTotals.male}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{districtTotals.female}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{districtTotals.total}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </TabsContent>

        {/* 2. Month-Wise Summary */}
        <TabsContent value="month" className="space-y-6">
          <div className="rounded-lg border bg-card p-5 no-print">
            <h3 className="mb-4 text-sm font-semibold text-foreground">
              Monthly Visits (Last 18 Active Months)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Male" stackId="a" fill="var(--color-chart-1)" />
                  <Bar dataKey="Female" stackId="a" fill="var(--color-chart-2)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Year</th>
                  <th className="px-4 py-3 font-medium">Month</th>
                  <th className="px-4 py-3 text-right font-medium">Male</th>
                  <th className="px-4 py-3 text-right font-medium">Female</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingMonth ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      Loading summary…
                    </td>
                  </tr>
                ) : (
                  monthRows.map((r) => (
                    <tr key={`${r.visit_year}-${r.visit_month}`}>
                      <td className="px-4 py-2.5 font-mono">{r.visit_year}</td>
                      <td className="px-4 py-2.5 font-medium">
                        {MONTH_NAMES[r.visit_month - 1] ?? r.visit_month}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">{r.male_count}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{r.female_count}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        {r.total_count}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-semibold">
                <tr>
                  <td colSpan={2} className="px-4 py-2.5">
                    Grand Total
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">{monthTotals.male}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{monthTotals.female}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{monthTotals.total}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </TabsContent>

        {/* 3. Patients by Date */}
        <TabsContent value="by-date" className="space-y-4">
          <div className="no-print flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-44"
              aria-label="Start date"
            />
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-44"
              aria-label="End date"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setStartDate("");
                setEndDate("");
              }}
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Clear dates
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Visit Date</th>
                  <th className="px-4 py-3 text-right font-medium">Total Patients</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingDates ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-muted-foreground">
                      Loading dates…
                    </td>
                  </tr>
                ) : dateRows.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-4 py-8 text-center text-muted-foreground">
                      No visits found in this date range.
                    </td>
                  </tr>
                ) : (
                  dateRows.map((r) => (
                    <tr key={r.visit_date}>
                      <td className="px-4 py-2 font-mono">{formatDisplayDate(r.visit_date)}</td>
                      <td className="px-4 py-2 text-right font-mono font-semibold">
                        {r.total_patients}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* 4. List of Patients */}
        <TabsContent value="list" className="space-y-4">
          <div className="no-print flex flex-wrap items-center gap-3 rounded-lg border bg-card p-4">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-44"
              aria-label="List start date"
            />
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-44"
              aria-label="List end date"
            />
            <Select value={districtFilter} onValueChange={setDistrictFilter}>
              <SelectTrigger className="w-44" aria-label="List district filter">
                <SelectValue placeholder="All districts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All districts</SelectItem>
                {(lookups?.districts ?? []).map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="ml-auto text-xs text-muted-foreground">
              Showing {patientRoster?.rows.length ?? 0} of {(patientRoster?.total ?? 0).toLocaleString()}
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 font-medium">ID</th>
                  <th className="px-3 py-2.5 font-medium">Visit Date</th>
                  <th className="px-3 py-2.5 font-medium">Patient Name</th>
                  <th className="px-3 py-2.5 font-medium">Age</th>
                  <th className="px-3 py-2.5 font-medium">Gender</th>
                  <th className="px-3 py-2.5 font-medium">District</th>
                  <th className="px-3 py-2.5 font-medium">Primary Diagnosis</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loadingRoster ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      Loading patient list…
                    </td>
                  </tr>
                ) : (
                  (patientRoster?.rows ?? []).map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-mono text-xs">{p.id}</td>
                      <td className="px-3 py-2 font-mono text-xs">{formatDisplayDate(p.visit_date)}</td>
                      <td className="px-3 py-2 font-medium">
                        <Link
                          to="/patients/$patientId"
                          params={{ patientId: String(p.id) }}
                          className="text-primary hover:underline"
                        >
                          {p.patient_name}
                        </Link>
                        <PatientRiskAlert flag={p.risk_flag} compact />
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">{p.age ?? "—"}</td>
                      <td className="px-3 py-2">{p.gender || "—"}</td>
                      <td className="px-3 py-2">{p.district || "—"}</td>
                      <td className="px-3 py-2 text-muted-foreground">{p.primary_diagnosis || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>
    </ClinicShell>
  );
}