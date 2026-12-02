import { ClinicLogo } from "@/components/clinic-logo";
import { CLINIC_HEADING, CLINIC_TITLE } from "@/lib/clinic-brand";
import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  FileBarChart2,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  RefreshCw,
  Stethoscope,
  ListOrdered,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { fetchClinicSetup } from "@/lib/clinic-queries";

const NAV_ITEMS = [
  { to: "/", label: "Main Menu", icon: LayoutDashboard },
  { to: "/patients", label: "Patients", icon: Users },
  { to: "/doctor-queue", label: "Queue", icon: ListOrdered },
  { to: "/reports", label: "Reports", icon: FileBarChart2 },
  { to: "/setup", label: "Clinic Setup", icon: Settings },
] as const;

export function ClinicShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, isStaff, loading, signOut, refreshRole } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const { data: setup } = useQuery({
    queryKey: ["clinic-setup", user?.id, isStaff],
    queryFn: fetchClinicSetup,
    staleTime: 60_000,
  });

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Stethoscope className="h-5 w-5 animate-pulse text-primary" />
          <span>Loading Antarman Clinic workspace…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-lg border bg-card p-8 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
            <Stethoscope className="h-6 w-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-foreground">
            {CLINIC_HEADING}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with your clinic staff account to access patient records, lab entries,
            prescriptions, and reports.
          </p>
          <Button asChild className="mt-6 w-full">
            <Link to="/login">Sign in to Antarman Clinic</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-lg border bg-card p-8 shadow-xs">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-accent text-primary">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-foreground">
            Clinic staff access required
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            You are signed in as{" "}
            <span className="font-medium text-foreground">{user.email}</span>, but this account
            does not have clinic staff permission yet. Patient records stay private until an
            administrator grants access.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={checkingRole}
              onClick={async () => {
                setCheckingRole(true);
                await refreshRole();
                setCheckingRole(false);
              }}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${checkingRole ? "animate-spin" : ""}`} />
              Check access
            </Button>
            <Button type="button" variant="ghost" onClick={() => void signOut()}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <div className="min-h-screen bg-background">
      <header className="no-print sticky top-0 z-30 border-b bg-card/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border text-foreground md:hidden"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link to="/" className="flex items-center gap-2.5 min-w-0">
              {setup?.logo_url ? (
                <ClinicLogo
                  src={setup.logo_url}
                  alt={setup.page_title || "Clinic logo"}
                  className="h-9 w-9 shrink-0 rounded-full border object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Stethoscope className="h-4 w-4" />
                </span>
              )}
              <div className="min-w-0">
                <div className="truncate font-serif text-base font-semibold leading-tight text-foreground">
                  {CLINIC_HEADING}
                </div>
                {setup?.page_title && (
                  <div className="truncate text-xs text-muted-foreground">{setup.page_title}</div>
                )}
              </div>
            </Link>
          </div>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive(to)
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <span className="hidden max-w-[180px] truncate text-xs text-muted-foreground lg:inline">
              {user.email}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="border-t bg-card px-4 py-3 md:hidden" aria-label="Mobile navigation">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${
                    isActive(to)
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="no-print mb-6 flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {children}
      </main>
    </div>
  );
}