import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  bookTokenInputSchema,
  bookingConfirmationText,
  finalizeAppointmentFollowupSchema,
  istTodayDateKey,
  normalizeWhatsAppDigits,
  turnAlert15mText,
  updateAvgWaitSchema,
} from "@/lib/queue";

async function assertClinicStaff(
  supabase: { rpc: (fn: "is_clinic_staff", args: { _user_id: string }) => PromiseLike<{ data: boolean | null; error: { message: string } | null }> },
  userId: string,
) {
  const { data: isStaff, error } = await supabase.rpc("is_clinic_staff", { _user_id: userId });
  if (error || !isStaff) {
    throw new Error("Clinic staff permission is required.");
  }
}

export const bookQueueToken = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => bookTokenInputSchema.parse(input))
  .handler(async ({ data }) => {
    const whatsappDigits = normalizeWhatsAppDigits(data.whatsappNumber);
    const queueDate = istTodayDateKey();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getClinicDisplayName, sendWhatsAppNotification } = await import(
      "@/lib/whatsapp.server"
    );

    const { data: rows, error } = await supabaseAdmin.rpc("book_clinic_token", {
      _patient_name: data.patientName.trim(),
      _whatsapp_number: whatsappDigits,
      _queue_date: queueDate,
    });
    if (error || !rows || !rows[0]) {
      throw new Error(error?.message ?? "Unable to generate a queue token right now.");
    }

    const booked = rows[0];
    const clinicName = await getClinicDisplayName();
    const baseOrigin =
      data.originUrl && /^https?:\/\//.test(data.originUrl)
        ? data.originUrl.replace(/\/+$/, "")
        : "https://clinic-management-kd.lovable.app";
    const statusUrl = `${baseOrigin}/queue?token=${booked.token_number}`;

    const waResult = await sendWhatsAppNotification({
      appointmentId: booked.appointment_id,
      messageType: "booking_confirmation",
      recipientPhone: whatsappDigits,
      messageBody: bookingConfirmationText({
        clinicName,
        patientName: data.patientName.trim(),
        tokenNumber: booked.token_number,
        activeToken: booked.active_token,
        statusUrl,
      }),
    });

    return {
      appointmentId: booked.appointment_id,
      tokenNumber: booked.token_number,
      queueDate: booked.queue_date,
      activeToken: booked.active_token,
      avgMinutesPerPatient: booked.avg_minutes_per_patient,
      patientsAhead: booked.patients_ahead,
      whatsappSent: waResult.sent,
      whatsappConfigured: waResult.configured,
      whatsappStatus: waResult.status,
    };
  });

export const getLiveQueueStatus = createServerFn({ method: "GET" })
  .inputValidator(
    (input: unknown) =>
      z
        .object({
          tokenNumber: z.number().int().positive().optional(),
        })
        .optional()
        .parse(input),
  )
  .handler(async ({ data }) => {
    const queueDate = istTodayDateKey();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: summaryRows, error } = await supabaseAdmin.rpc("get_live_queue_summary", {
      _queue_date: queueDate,
    });
    if (error) throw new Error(error.message);
    const summary = summaryRows?.[0] ?? {
      queue_date: queueDate,
      active_token: 0,
      total_tokens: 0,
      waiting_count: 0,
      avg_minutes_per_patient: 15,
      updated_at: new Date().toISOString(),
    };

    let ticket: {
      tokenNumber: number;
      status: string;
      patientsAhead: number;
    } | null = null;

    if (data?.tokenNumber) {
      const { data: ticketRows } = await supabaseAdmin.rpc("get_queue_ticket_status", {
        _queue_date: queueDate,
        _token_number: data.tokenNumber,
      });
      const row = ticketRows?.[0];
      if (row) {
        ticket = {
          tokenNumber: row.token_number,
          status: row.status,
          patientsAhead: row.patients_ahead,
        };
      }
    }

    return {
      queueDate: summary.queue_date,
      activeToken: summary.active_token,
      totalTokens: summary.total_tokens,
      waitingCount: summary.waiting_count,
      avgMinutesPerPatient: summary.avg_minutes_per_patient,
      updatedAt: summary.updated_at,
      ticket,
    };
  });

export const getDoctorQueueState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertClinicStaff(context.supabase, context.userId);
    const queueDate = istTodayDateKey();
    const { isWhatsAppConfigured } = await import("@/lib/whatsapp.server");

    const [statusRes, apptsRes, logsRes] = await Promise.all([
      context.supabase.from("clinic_status").select("*").eq("id", 1).maybeSingle(),
      context.supabase
        .from("appointments")
        .select("*")
        .eq("queue_date", queueDate)
        .order("token_number", { ascending: true })
        .limit(300),
      context.supabase
        .from("whatsapp_outbound_messages")
        .select("id, appointment_id, message_type, status, error_message, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    if (statusRes.error) throw new Error(statusRes.error.message);
    if (apptsRes.error) throw new Error(apptsRes.error.message);

    const status = statusRes.data;
    const activeToken = status && status.queue_date === queueDate ? status.active_token : 0;
    const avgMinutesPerPatient = status?.avg_minutes_per_patient ?? 15;

    return {
      queueDate,
      activeToken,
      avgMinutesPerPatient,
      appointments: apptsRes.data ?? [],
      recentMessages: logsRes.data ?? [],
      whatsappConfigured: isWhatsAppConfigured(),
    };
  });

export const callNextQueuePatient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertClinicStaff(context.supabase, context.userId);
    const queueDate = istTodayDateKey();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getClinicDisplayName, sendWhatsAppNotification } = await import(
      "@/lib/whatsapp.server"
    );

    const { data: todayRows, error } = await supabaseAdmin
      .from("appointments")
      .select("*")
      .eq("queue_date", queueDate)
      .order("token_number", { ascending: true })
      .limit(300);
    if (error) throw new Error(error.message);

    const rows = todayRows ?? [];
    const currentActive = rows.find((r) => r.status === "in_consultation");
    const waitingRows = rows.filter((r) => r.status === "waiting");
    const nextPatient = waitingRows[0] ?? null;
    const upcomingAlertPatient = waitingRows[1] ?? null;

    if (currentActive) {
      const { error: completeErr } = await supabaseAdmin
        .from("appointments")
        .update({ status: "completed" })
        .eq("id", currentActive.id);
      if (completeErr) throw new Error(completeErr.message);
    }

    let newActiveToken = 0;
    if (nextPatient) {
      newActiveToken = nextPatient.token_number;
      const { error: nextErr } = await supabaseAdmin
        .from("appointments")
        .update({ status: "in_consultation" })
        .eq("id", nextPatient.id);
      if (nextErr) throw new Error(nextErr.message);
    }

    const { error: statusErr } = await supabaseAdmin
      .from("clinic_status")
      .upsert({
        id: 1,
        queue_date: queueDate,
        active_token: newActiveToken,
        updated_at: new Date().toISOString(),
      });
    if (statusErr) throw new Error(statusErr.message);

    let alertSent = false;
    let alertStatus: string | null = null;
    let alertToken: number | null = null;

    if (upcomingAlertPatient && !upcomingAlertPatient.alert_15m_sent) {
      const clinicName = await getClinicDisplayName();
      const waResult = await sendWhatsAppNotification({
        appointmentId: upcomingAlertPatient.id,
        messageType: "turn_alert_15m",
        recipientPhone: upcomingAlertPatient.whatsapp_number,
        messageBody: turnAlert15mText({
          clinicName,
          patientName: upcomingAlertPatient.patient_name,
          tokenNumber: upcomingAlertPatient.token_number,
          activeToken: newActiveToken,
        }),
      });
      alertToken = upcomingAlertPatient.token_number;
      alertStatus = waResult.status;
      if (waResult.sent) {
        alertSent = true;
        await supabaseAdmin
          .from("appointments")
          .update({ alert_15m_sent: true })
          .eq("id", upcomingAlertPatient.id);
      }
    }

    return {
      completedToken: currentActive?.token_number ?? null,
      activeToken: newActiveToken,
      activePatientName: nextPatient?.patient_name ?? null,
      alertToken,
      alertSent,
      alertStatus,
    };
  });

export const updateQueueAvgMinutes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => updateAvgWaitSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertClinicStaff(context.supabase, context.userId);
    const queueDate = istTodayDateKey();
    const { error } = await context.supabase.from("clinic_status").upsert({
      id: 1,
      queue_date: queueDate,
      avg_minutes_per_patient: data.avgMinutesPerPatient,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return { avgMinutesPerPatient: data.avgMinutesPerPatient };
  });

export const cancelQueueAppointment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ appointmentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertClinicStaff(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("appointments")
      .update({ status: "cancelled" })
      .eq("id", data.appointmentId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const completeAppointmentFollowup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => finalizeAppointmentFollowupSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertClinicStaff(context.supabase, context.userId);
    const queueDate = istTodayDateKey();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let targetId = data.appointmentId ?? null;

    if (!targetId) {
      const { data: byPatient } = await supabaseAdmin
        .from("appointments")
        .select("id")
        .eq("queue_date", queueDate)
        .eq("patient_id", data.patientId)
        .in("status", ["in_consultation", "waiting", "completed"])
        .order("token_number", { ascending: false })
        .limit(1)
        .maybeSingle();
      targetId = byPatient?.id ?? null;
    }

    if (!targetId && data.patientPhone) {
      try {
        const digits = normalizeWhatsAppDigits(data.patientPhone);
        const { data: byPhone } = await supabaseAdmin
          .from("appointments")
          .select("id")
          .eq("queue_date", queueDate)
          .eq("whatsapp_number", digits)
          .in("status", ["in_consultation", "waiting"])
          .order("token_number", { ascending: true })
          .limit(1)
          .maybeSingle();
        targetId = byPhone?.id ?? null;
      } catch {
        targetId = null;
      }
    }

    if (!targetId) {
      return { updated: false, appointmentId: null };
    }

    const { error } = await supabaseAdmin
      .from("appointments")
      .update({
        patient_id: data.patientId,
        status: "completed",
        followup_date: data.followupDate,
        followup_sent: false,
      })
      .eq("id", targetId);
    if (error) throw new Error(error.message);

    return { updated: true, appointmentId: targetId };
  });

export const triggerDailyFollowups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertClinicStaff(context.supabase, context.userId);
    const { runDailyFollowups } = await import("@/lib/whatsapp.server");
    return runDailyFollowups();
  });