import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { CLINIC_TITLE } from "@/lib/clinic-brand";
import { dailyFollowupReminderText, istTodayDateKey } from "@/lib/queue";
import type { Database, Json } from "@/integrations/supabase/types";

const WHATSAPP_GATEWAY_URL = "https://connector-gateway.lovable.dev/whatsapp";

export type OutboundMessageType = "booking_confirmation" | "turn_alert_15m" | "daily_followup";

export interface SendWhatsAppResult {
  sent: boolean;
  configured: boolean;
  status: "accepted" | "failed" | "skipped_unconfigured";
  providerMessageId: string | null;
  error: string | null;
}

const STATUS_RANK: Record<string, number> = {
  queued: 0,
  accepted: 1,
  sent: 2,
  delivered: 3,
  read: 4,
  failed: 5,
};

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["WHATSAPP_API_KEY"]);
}

export async function getClinicDisplayName(): Promise<string> {
  const { data } = await supabaseAdmin
    .from("clinic_setup")
    .select("page_title")
    .eq("id", 1)
    .maybeSingle();
  return data?.page_title?.trim() || CLINIC_TITLE;
}

export async function sendWhatsAppNotification(params: {
  appointmentId: string | null;
  messageType: OutboundMessageType;
  recipientPhone: string;
  messageBody: string;
}): Promise<SendWhatsAppResult> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const whatsappKey = process.env["WHATSAPP_API_KEY"];

  if (!lovableKey || !whatsappKey) {
    const errorMsg = "WhatsApp Business connector is not connected yet.";
    await supabaseAdmin.from("whatsapp_outbound_messages").insert({
      appointment_id: params.appointmentId,
      message_type: params.messageType,
      recipient_phone: params.recipientPhone,
      message_body: params.messageBody,
      status: "skipped_unconfigured",
      error_message: errorMsg,
    });
    return {
      sent: false,
      configured: false,
      status: "skipped_unconfigured",
      providerMessageId: null,
      error: errorMsg,
    };
  }

  try {
    const response = await fetch(`${WHATSAPP_GATEWAY_URL}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": whatsappKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: params.recipientPhone,
        type: "text",
        text: { body: params.messageBody },
      }),
    });

    const responseText = await response.text();
    if (!response.ok) {
      const errorMsg = `WhatsApp send failed [${response.status}]: ${responseText.slice(0, 500)}`;
      console.error(errorMsg);
      await supabaseAdmin.from("whatsapp_outbound_messages").insert({
        appointment_id: params.appointmentId,
        message_type: params.messageType,
        recipient_phone: params.recipientPhone,
        message_body: params.messageBody,
        status: "failed",
        error_message: errorMsg,
        failed_at: new Date().toISOString(),
      });
      return {
        sent: false,
        configured: true,
        status: "failed",
        providerMessageId: null,
        error: errorMsg,
      };
    }

    let providerMessageId: string | null = null;
    try {
      const parsed = JSON.parse(responseText) as { messages?: Array<{ id?: string }> };
      providerMessageId = parsed.messages?.[0]?.id ?? null;
    } catch {
      providerMessageId = null;
    }

    await supabaseAdmin.from("whatsapp_outbound_messages").insert({
      appointment_id: params.appointmentId,
      message_type: params.messageType,
      recipient_phone: params.recipientPhone,
      message_body: params.messageBody,
      provider_message_id: providerMessageId,
      status: "accepted",
    });

    if (providerMessageId) {
      await reconcileStoredStatusesForMessage(providerMessageId);
    }

    return {
      sent: true,
      configured: true,
      status: "accepted",
      providerMessageId,
      error: null,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Unknown WhatsApp network error";
    console.error("WhatsApp send exception:", errorMsg);
    await supabaseAdmin.from("whatsapp_outbound_messages").insert({
      appointment_id: params.appointmentId,
      message_type: params.messageType,
      recipient_phone: params.recipientPhone,
      message_body: params.messageBody,
      status: "failed",
      error_message: errorMsg,
      failed_at: new Date().toISOString(),
    });
    return {
      sent: false,
      configured: true,
      status: "failed",
      providerMessageId: null,
      error: errorMsg,
    };
  }
}

interface MetaStatusEntry {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: Json;
}

function extractStatuses(payload: Json): MetaStatusEntry[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return [];
  const entry = (payload as Record<string, unknown>)["entry"];
  if (!Array.isArray(entry)) return [];
  const result: MetaStatusEntry[] = [];
  for (const item of entry) {
    const changes =
      item && typeof item === "object" ? (item as Record<string, unknown>)["changes"] : null;
    if (!Array.isArray(changes)) continue;
    for (const change of changes) {
      const value =
        change && typeof change === "object" ? (change as Record<string, unknown>)["value"] : null;
      const statuses =
        value && typeof value === "object" ? (value as Record<string, unknown>)["statuses"] : null;
      if (!Array.isArray(statuses)) continue;
      for (const st of statuses) {
        if (st && typeof st === "object") result.push(st as MetaStatusEntry);
      }
    }
  }
  return result;
}

function toProviderIsoTime(unixSeconds?: string): string | null {
  if (!unixSeconds || !/^\d+$/.test(unixSeconds)) return null;
  const ms = Number(unixSeconds) * 1000;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export async function processWebhookEventRow(row: {
  id: string;
  event: string;
  payload: Json;
  attempt_count: number;
}): Promise<{ completed: boolean; deferred: boolean; error: string | null }> {
  if (row.event !== "whatsapp.status") {
    const { error } = await supabaseAdmin
      .from("whatsapp_webhook_events")
      .update({
        processed_at: new Date().toISOString(),
        processing_error: null,
        attempt_count: row.attempt_count + 1,
      })
      .eq("id", row.id);
    if (error) return { completed: false, deferred: false, error: error.message };
    return { completed: true, deferred: false, error: null };
  }

  const statuses = extractStatuses(row.payload);
  let unmatched = false;

  for (const st of statuses) {
    if (!st.id || !st.status) continue;
    const { data: msg, error: readErr } = await supabaseAdmin
      .from("whatsapp_outbound_messages")
      .select("id, status, sent_at, delivered_at, read_at, failed_at, provider_errors")
      .eq("provider_message_id", st.id)
      .maybeSingle();

    if (readErr) return { completed: false, deferred: false, error: readErr.message };
    if (!msg) {
      unmatched = true;
      continue;
    }

    const providerTime = toProviderIsoTime(st.timestamp);
    const currentRank = STATUS_RANK[msg.status] ?? 0;
    const incomingRank = STATUS_RANK[st.status] ?? -1;
    const patch: Database["public"]["Tables"]["whatsapp_outbound_messages"]["Update"] = {};

    if (incomingRank > currentRank && ["sent", "delivered", "read", "failed"].includes(st.status)) {
      patch.status = st.status;
    }
    if (st.status === "sent" && !msg.sent_at && providerTime) patch.sent_at = providerTime;
    if (st.status === "delivered" && !msg.delivered_at && providerTime) {
      patch.delivered_at = providerTime;
    }
    if (st.status === "read" && !msg.read_at && providerTime) patch.read_at = providerTime;
    if (st.status === "failed") {
      if (!msg.failed_at && providerTime) patch.failed_at = providerTime;
      if (st.errors) patch.provider_errors = st.errors;
    }

    if (Object.keys(patch).length > 0) {
      const { error: updErr } = await supabaseAdmin
        .from("whatsapp_outbound_messages")
        .update(patch)
        .eq("id", msg.id);
      if (updErr) return { completed: false, deferred: false, error: updErr.message };
    }
  }

  if (unmatched) {
    const retryAt = new Date(Date.now() + 60_000 * Math.min(30, row.attempt_count + 1)).toISOString();
    await supabaseAdmin
      .from("whatsapp_webhook_events")
      .update({
        attempt_count: row.attempt_count + 1,
        next_retry_at: retryAt,
        processing_error: "Deferred: awaiting matching outbound message record.",
      })
      .eq("id", row.id);
    return { completed: false, deferred: true, error: null };
  }

  const { error: doneErr } = await supabaseAdmin
    .from("whatsapp_webhook_events")
    .update({
      processed_at: new Date().toISOString(),
      processing_error: null,
      next_retry_at: null,
      attempt_count: row.attempt_count + 1,
    })
    .eq("id", row.id);
  if (doneErr) return { completed: false, deferred: false, error: doneErr.message };
  return { completed: true, deferred: false, error: null };
}

export async function reconcileStoredStatusesForMessage(providerMessageId: string): Promise<void> {
  const { data } = await supabaseAdmin
    .from("whatsapp_webhook_events")
    .select("id, event, payload, attempt_count")
    .eq("event", "whatsapp.status")
    .is("processed_at", null)
    .order("received_at", { ascending: true })
    .limit(20);

  if (!data?.length) return;
  for (const row of data) {
    const statuses = extractStatuses(row.payload);
    if (statuses.some((s) => s.id === providerMessageId)) {
      await processWebhookEventRow(row);
    }
  }
}

export async function recoverPendingWebhookEvents(): Promise<number> {
  const nowIso = new Date().toISOString();
  const { data } = await supabaseAdmin
    .from("whatsapp_webhook_events")
    .select("id, event, payload, attempt_count")
    .is("processed_at", null)
    .or(`next_retry_at.is.null,next_retry_at.lte.${nowIso}`)
    .order("next_retry_at", { ascending: true, nullsFirst: true })
    .limit(10);

  if (!data?.length) return 0;
  let recovered = 0;
  for (const row of data) {
    const result = await processWebhookEventRow(row);
    if (result.completed) recovered += 1;
  }
  return recovered;
}

export async function runDailyFollowups(targetDate?: string) {
  const dateKey = targetDate ?? istTodayDateKey();
  const clinicName = await getClinicDisplayName();

  const { data: dueAppointments, error } = await supabaseAdmin
    .from("appointments")
    .select("id, patient_name, whatsapp_number, followup_date")
    .eq("followup_date", dateKey)
    .eq("followup_sent", false)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) throw new Error(`Failed to query due follow-ups: ${error.message}`);

  let sentCount = 0;
  let skippedUnconfigured = 0;
  let failedCount = 0;

  for (const appt of dueAppointments ?? []) {
    const result = await sendWhatsAppNotification({
      appointmentId: appt.id,
      messageType: "daily_followup",
      recipientPhone: appt.whatsapp_number,
      messageBody: dailyFollowupReminderText({
        clinicName,
        patientName: appt.patient_name,
        followupDate: appt.followup_date ?? dateKey,
      }),
    });

    if (result.sent) {
      await supabaseAdmin
        .from("appointments")
        .update({ followup_sent: true })
        .eq("id", appt.id);
      sentCount += 1;
    } else if (!result.configured) {
      skippedUnconfigured += 1;
    } else {
      failedCount += 1;
    }
  }

  return {
    date: dateKey,
    dueCount: dueAppointments?.length ?? 0,
    sentCount,
    skippedUnconfigured,
    failedCount,
    whatsappConfigured: isWhatsAppConfigured(),
  };
}