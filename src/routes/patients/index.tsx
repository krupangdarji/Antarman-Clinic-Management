import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search, UserPlus, ChevronLeft, ChevronRight, Printer, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { fetchLookupOptions, formatDisplayDate, type PatientRow } from "@/lib/clinic-queries";

export const Route = createFileRoute("/patients/")({
  head: () => ({
    meta: [
      { title: "Patients — અંતરમન ક્લિનિક | Antarman Clinic" },
      { name: "description", content: "Search, filter, and manage clinic patient records." },
      { property: "og:title", content: "Patients — અંતરમન ક્લિનિક | Antarman Clinic" },
      { property: "og:description", content: "Search, filter, and manage clinic patient records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PatientsListPage,
});

const PAGE_SIZE = 25;

function PatientsListPage() {
  const { isStaff } = useAuth();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("all");
  const [gender, setGender] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const { data: lookups } = useQuery({
    queryKey: ["patient-lookups"],
    queryFn: fetchLookupOptions,
    enabled: isStaff,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["patients-list", page, search, district, gender, fromDate, toDate],
    enabled: isStaff,
    queryFn: async () => {
      let query = supabase
        .from("patients")
        .select("*", { count: "exact" })
        .order("id", { ascending: false });

      const q = search.trim();
      if (q) {
        const asNum = Number(q);
        if (Number.isInteger(asNum) && asNum > 0) {
          query = query.or(
            `id.eq.${asNum},patient_name.ilike.%${q}%,cell_no.ilike.%${q}%,primary_diagnosis.ilike.%${q}%`,
          );
        } else {
          query = query.or(
            `patient_name.ilike.%${q}%,cell_no.ilike.%${q}%,primary_diagnosis.ilike.%${q}%`,
          );
        }
      }
      if (district !== "all") query = query.eq("district", district);
      if (gender !== "all") query = query.eq("gender", gender);
      if (fromDate) query = query.gte("visit_date", fromDate);
      if (toDate) query = query.lte("visit_date", toDate);

      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data: rows, error, count } = await query.range(from, to);
      if (error) throw error;
      return { rows: (rows ?? []) as PatientRow[], total: count ?? 0 };
    },
  });

  const total = data?.total ?? 0;
  const rows = data?.rows ?? [];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const resetFilters = () => {
    setSearch("");
    setDistrict("all");
    setGender("all");
    setFromDate("");
    setToDate("");
    setPage(0);
  };

  return (
    <ClinicShell
      title="Patients"
      subtitle={`${total.toLocaleString()} patient records in Lovable Cloud`}
      actions={
        <>
        <TodayFollowupsButton />
        <Button asChild>
          <Link to="/patients/new">
            <UserPlus className="mr-2 h-4 w-4" />
            New Patient
          </Link>
        </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Filter bar */}
        <div className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search ID, name, cell, or diagnosis…"
              className="pl-9"
              aria-label="Search patients"
            />
          </div>

          <Select
            value={district}
            onValueChange={(v) => {
              setDistrict(v);
              setPage(0);
            }}
          >
            <SelectTrigger aria-label="Filter by district">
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

          <Select
            value={gender}
            onValueChange={(v) => {
              setGender(v);
              setPage(0);
            }}
          >
            <SelectTrigger aria-label="Filter by gender">
              <SelectValue placeholder="All genders" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All genders</SelectItem>
              <SelectItem value="Male">Male</SelectItem>
              <SelectItem value="Female">Female</SelectItem>
            </SelectContent>
          </Select>

          <Input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(0);
            }}
            aria-label="Visit date from"
          />

          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(0);
              }}
              aria-label="Visit date to"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={resetFilters}
              title="Reset filters"
              aria-label="Reset filters"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Visit Date</th>
                <th className="px-4 py-3 font-medium">Patient Name</th>
                <th className="px-4 py-3 font-medium">Age / Gender</th>
                <th className="px-4 py-3 font-medium">District</th>
                <th className="px-4 py-3 font-medium">Cell No</th>
                <th className="px-4 py-3 font-medium">Primary Diagnosis</th>
                <th className="px-4 py-3 text-right font-medium">Print</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    Loading patients…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    No patients match your current filters.
                  </td>
                </tr>
              ) : (
                rows.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/40">
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">#{p.id}</td>
                    <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">
                      {formatDisplayDate(p.visit_date)}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      <Link
                        to="/patients/$patientId"
                        params={{ patientId: String(p.id) }}
                        className="text-primary hover:underline"
                      >
                        {p.patient_name}
                      </Link>
                      <PatientRiskAlert flag={p.risk_flag} compact />
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">
                      {p.age != null ? `${p.age}y` : "—"} {p.gender ? `· ${p.gender}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{p.district || "—"}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                      {p.cell_no || "—"}
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-2.5 text-muted-foreground">
                      {p.primary_diagnosis || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button asChild variant="ghost" size="icon" title="Print patient sheet">
                        <Link
                          to="/patients/$patientId/print"
                          params={{ patientId: String(p.id) }}
                          search={{ header: "with" }}
                        >
                          <Printer className="h-4 w-4" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <div>
            Showing {total === 0 ? 0 : page * PAGE_SIZE + 1}–
            {Math.min((page + 1) * PAGE_SIZE, total)} of {total.toLocaleString()}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              Previous
            </Button>
            <span className="font-mono text-xs">
              Page {page + 1} / {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </ClinicShell>
  );
}