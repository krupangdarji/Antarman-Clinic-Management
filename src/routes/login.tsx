import { ClinicLogo } from "@/components/clinic-logo";
import { CLINIC_HEADING, CLINIC_TITLE } from "@/lib/clinic-brand";
import { useState, useEffect, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Phone, MapPin, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/lib/auth-context";
import { fetchClinicBranding } from "@/lib/clinic-queries";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign In — અંતરમન ક્લિનિક | Antarman Clinic" },
      { name: "description", content: "Sign in to Antarman Clinic clinical patient records." },
      { property: "og:title", content: "Sign In — અંતરમન ક્લિનિક | Antarman Clinic" },
      { property: "og:description", content: "Sign in to Antarman Clinic clinical patient records." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

type AuthMode = "signin" | "signup" | "forgot";

function LoginPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: setup } = useQuery({
    queryKey: ["clinic-branding"],
    queryFn: fetchClinicBranding,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!loading && user) {
      void navigate({ to: "/" });
    }
  }, [loading, user, navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error("Please enter your email address.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("Password reset link sent. Check your inbox to set a new password.");
      } else if (mode === "signup") {
        if (password.length < 6) {
          toast.error("Password must be at least 6 characters.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setNotice(
            "Account created. Please check your email to confirm your address before signing in.",
          );
        } else {
          void navigate({ to: "/" });
        }
      } else {
        if (!password) {
          toast.error("Please enter your password.");
          return;
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        void navigate({ to: "/" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOAuth(provider: "google" | "lovable") {
    setSubmitting(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error(result.error.message || "Sign-in failed.");
        return;
      }
      if (result.redirected) return;
      void navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="flex flex-col justify-between border-b bg-card p-8 lg:border-r lg:border-b-0 lg:p-12">
        <div className="flex items-center gap-2.5 text-sm font-medium text-primary">
          <Stethoscope className="h-5 w-5" />
          <span>Antarman Clinic</span>
        </div>

        <div className="my-10 max-w-md">
          {setup?.logo_url && (
            <ClinicLogo
              src={setup.logo_url}
              alt={setup.page_title || "Clinic Doctor"}
              className="mb-6 h-24 w-24 rounded-full border-2 border-primary/20 object-cover shadow-xs"
            />
          )}
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {CLINIC_HEADING}
          </h1>
          {setup?.page_subtitle && (
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {setup.page_subtitle}
            </p>
          )}
        </div>

        <div className="space-y-2 border-t pt-6 text-xs text-muted-foreground">
          {setup?.address && (
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="whitespace-pre-line">{setup.address}</span>
            </div>
          )}
          {setup?.appointment_no && (
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="font-mono">Appointments: {setup.appointment_no}</span>
            </div>
          )}
        </div>
      </section>

      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm space-y-6">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-foreground">
              {mode === "signin"
                ? "Staff sign in"
                : mode === "signup"
                  ? "Create staff account"
                  : "Reset password"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "signin"
                ? "Access patient charts, labs, prescriptions, and clinic reports."
                : mode === "signup"
                  ? "Register your clinic email to request staff access."
                  : "Enter your email and we will send you a password reset link."}
            </p>
          </div>

          {notice && (
            <div className="rounded-md border border-primary/30 bg-accent px-3.5 py-2.5 text-sm text-accent-foreground">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@clinic.org"
                required
              />
            </div>

            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  {mode === "signin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("forgot");
                        setNotice(null);
                      }}
                      className="text-xs text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? "Please wait…"
                : mode === "signin"
                  ? "Sign in"
                  : mode === "signup"
                    ? "Create account"
                    : "Send reset link"}
            </Button>
          </form>

          {mode !== "forgot" && (
            <>
              <div className="relative text-center text-xs text-muted-foreground">
                <span className="bg-background px-2 relative z-10">Or continue with</span>
                <div className="absolute inset-x-0 top-1/2 border-t" />
              </div>

              <div className="grid gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void handleOAuth("google")}
                >
                  Continue with Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void handleOAuth("lovable")}
                >
                  <LovableMark />
                  Continue with Lovable
                </Button>
              </div>
            </>
          )}

          <div className="text-center text-sm text-muted-foreground">
            {mode === "signin" ? (
              <>
                Need an account?{" "}
                <button
                  type="button"
                  className="font-medium text-primary hover:underline"
                  onClick={() => {
                    setMode("signup");
                    setNotice(null);
                  }}
                >
                  Create one
                </button>
              </>
            ) : (
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => {
                  setMode("signin");
                  setNotice(null);
                }}
              >
                Back to sign in
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}