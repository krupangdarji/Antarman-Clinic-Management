<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project Rules

- **Clinic data access:** Gate all patient, lab, prescription, and setup write operations on `public.is_clinic_staff(auth.uid())` backed by `public.user_roles`, never on bare `authenticated` or client-side checks, because the app stores private medical records.
- **Summary queries & pagination:** Aggregate clinic summaries (`get_district_summary`, `get_month_summary`, `get_patients_by_date`, `get_patient_lookup_options`) in SQL RPCs and paginate patient lists with `.range()`, because the Data API caps direct table selects at 1,000 rows.
- **Clinic settings reads:** Full setup reads require the database staff predicate; public branding uses only the fixed-row, explicitly projected `get_clinic_branding` RPC, so sign-in branding does not expose the settings table.
- **Dashboard follow-ups:** Store the optional follow-up date on patients and aggregate via the staff-only `get_followup_summary` RPC using the viewer's local calendar date, so counts are not truncated by row limits.
- **Dashboard privacy:** Keep masking state in memory and reset it on staff identity changes, so diagnosis visibility is not persisted between sessions.
- **Prescription sharing:** Reuse `PrintablePatientDocument` for print pages and offscreen dashboard capture; dynamically import PDF/canvas packages only inside browser actions to keep SSR safe.
- **WhatsApp delivery:** Generate PDFs locally without uploading them, normalize Indian phone numbers before sharing, and use the native file chooser on supported mobile devices or a download plus WhatsApp link on desktop; browsers cannot target or automatically attach to WhatsApp.
- **Consultation structure:** Store MSE findings as validated category arrays and a constrained risk flag on each patient, with warnings wherever patient headers or roster entries are rendered.
- **MSE compatibility:** Keep existing category keys, store subjective mood and additional notes as single-entry arrays in the same MSE object, and reuse MentalStatusFields for initial and follow-up consultations so existing records, encrypted drafts, and visit histories retain findings without schema changes.
- **Offline consultation drafts:** Encrypt staff/patient-scoped localStorage drafts every three seconds with non-extractable AES-GCM keys stored in IndexedDB; restore only after staff authorization and clear only successfully saved fields to retain pending prescription inputs.
- **Follow-up reminders:** Page through all due-today records and send reminders individually, never broadcast a confidential roster to a patient.
- **Queue & online slot booking:** Keep public token booking (`/queue`), WhatsApp webhook/cron routes, and Google Calendar free-slot booking (`/book-slot`) in server functions/routes backed by the connector gateway, and gate all doctor queue mutations on `public.is_clinic_staff`.
