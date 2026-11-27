import { ClinicLogo } from "@/components/clinic-logo";
import { CLINIC_HEADING, CLINIC_TITLE } from "@/lib/clinic-brand";
import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, Phone, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ClinicShell } from "@/components/clinic-shell";
import { supabase } from "@/integrations/supabase/client";
import { fetchClinicSetup } from "@/lib/clinic-queries";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "Clinic Setup — અંતરમન ક્લિનિક | Antarman Clinic" },
      { name: "description", content: "Configure clinic header, doctor credentials, and contact details." },
      { property: "og:title", content: "Clinic Setup — અંતરમન ક્લિનિક | Antarman Clinic" },
      { property: "og:description", content: "Configure clinic header, doctor credentials, and contact details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ClinicSetupPage,
});

function ClinicSetupPage() {
  const { user, isStaff } = useAuth();
  const queryClient = useQueryClient();
  const { data: setup, isLoading } = useQuery({
    queryKey: ["clinic-setup", user?.id, isStaff],
    queryFn: fetchClinicSetup,
  });

  const [pageTitle, setPageTitle] = useState("");
  const [pageSubtitle, setPageSubtitle] = useState("");
  const [doctorQualification, setDoctorQualification] = useState("MD Psychiatry");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [address, setAddress] = useState("");
  const [appointmentNo, setAppointmentNo] = useState("");
  const [facebook, setFacebook] = useState("");
  const [twitter, setTwitter] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!setup) return;
    setPageTitle(setup.page_title);
    setPageSubtitle(setup.page_subtitle);
    setDoctorQualification(setup.doctor_qualification);
    setRegistrationNumber(setup.registration_no);
    setLogoUrl(setup.logo_url);
    setAddress(setup.address);
    setAppointmentNo(setup.appointment_no);
    setFacebook(setup.facebook);
    setTwitter(setup.twitter);
  }, [setup]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!pageTitle.trim()) {
      toast.error("Page title is required.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("clinic_setup").upsert({
      id: 1,
      page_title: pageTitle.trim(),
      page_subtitle: pageSubtitle.trim(),
      doctor_qualification: doctorQualification.trim(),
      registration_no: registrationNumber.trim(),
      logo_url: logoUrl.trim(),
      address: address.trim(),
      appointment_no: appointmentNo.trim(),
      facebook: facebook.trim(),
      twitter: twitter.trim(),
    });
    setSaving(false);
    if (error) {
      toast.error("Failed to save setup: " + error.message);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["clinic-setup"] });
    await queryClient.invalidateQueries({ queryKey: ["clinic-branding"] });
    toast.success("Clinic setup saved.");
  }

  return (
    <ClinicShell
      title="Clinic Setup"
      subtitle="Configure the doctor title, qualifications, address, and logo printed on patient prescription sheets."
    >
      <div className="grid gap-8 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-5 rounded-lg border bg-card p-6 lg:col-span-7">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading clinic setup…</p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="page-title">Page Title (Doctor / Clinic Name)</Label>
                <Input
                  id="page-title"
                  value={pageTitle}
                  onChange={(e) => setPageTitle(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="page-subtitle">Page Sub-Title (Qualifications & Registration)</Label>
                <Textarea
                  id="page-subtitle"
                  rows={4}
                  value={pageSubtitle}
                  onChange={(e) => setPageSubtitle(e.target.value)}
                  maxLength={300}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5"><Label htmlFor="doctor-qualification">Doctor Qualification</Label><Input id="doctor-qualification" value={doctorQualification} onChange={(e) => setDoctorQualification(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="registration-number">NMC/GMC Registration Number (optional)</Label><Input id="registration-number" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} /></div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address">Clinic Address</Label>
                <Textarea
                  id="address"
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={255}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="appointment-no">Appointment No</Label>
                  <Input
                    id="appointment-no"
                    value={appointmentNo}
                    onChange={(e) => setAppointmentNo(e.target.value)}
                    maxLength={20}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="logo-url">Logo Image URL</Label>
                  <Input
                    id="logo-url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="/__l5e/assets-v1/..."
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="facebook">Facebook</Label>
                  <Input
                    id="facebook"
                    value={facebook}
                    onChange={(e) => setFacebook(e.target.value)}
                    maxLength={30}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="twitter">Twitter</Label>
                  <Input
                    id="twitter"
                    value={twitter}
                    onChange={(e) => setTwitter(e.target.value)}
                    maxLength={30}
                  />
                </div>
              </div>

              <div className="flex justify-end border-t pt-4">
                <Button type="submit" disabled={saving}>
                  <Save className="mr-2 h-4 w-4" />
                  {saving ? "Saving…" : "Save Clinic Setup"}
                </Button>
              </div>
            </>
          )}
        </form>

        <aside className="lg:col-span-5">
          <div className="rounded-lg border bg-card p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Letterhead Preview
            </h2>
            <div className="mt-4 rounded-md border bg-background p-5">
              <div className="flex items-start justify-between gap-4 border-b pb-4">
                <div>
                  <div className="font-serif text-lg font-bold text-foreground">
                    {pageTitle || CLINIC_TITLE}
                  </div>
                  <p className="mt-1 text-xs font-semibold">{doctorQualification}</p>
                  {registrationNumber && <p className="text-xs">NMC/GMC Registration: {registrationNumber}</p>}
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                    {pageSubtitle || "Credentials and registration"}
                  </p>
                </div>
                {logoUrl && (
                  <ClinicLogo
                    src={logoUrl}
                    alt="Clinic logo preview"
                    className="h-16 w-16 shrink-0 rounded-md border object-cover"
                  />
                )}
              </div>
              <div className="mt-4 space-y-1 text-xs text-muted-foreground">
                {address && (
                  <div className="flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="whitespace-pre-line">{address}</span>
                  </div>
                )}
                {appointmentNo && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="font-mono">{appointmentNo}</span>
                  </div>
                )}
                {(facebook || twitter) && (
                  <div className="pt-1 text-[11px]">
                    {facebook && <span className="mr-3">FB: {facebook}</span>}
                    {twitter && <span>Twitter: {twitter}</span>}
                  </div>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </ClinicShell>
  );
}