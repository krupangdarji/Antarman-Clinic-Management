import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhookRequest } from "@lovable.dev/webhooks-js";
import type { Json } from "@/integrations/supabase/types";

const MAX_WEBHOOK_BODY_BYTES = 4 * 1024 * 1024;

export const Route = createFileRoute("/api/public/whatsapp/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_API_KEY"];
        if (!secret) {
          return new Response("WhatsApp webhook secret not configured", { status: 503 });
        }

        let verifiedBody: string;
        try {
          const verified = await verifyWebhookRequest(request, {
            secret,
            maxBodyBytes: MAX_WEBHOOK_BODY_BYTES,
          });
          verifiedBody =
            typeof verified === "string"
              ? verified
              : typeof (verified as { rawBody?: unknown })?.rawBody === "string"
                ? (verified as { rawBody: string }).rawBody
                : JSON.stringify(verified);
        } catch (err) {
          console.error("WhatsApp webhook signature verification failed:", err);
          return new Response("Invalid webhook signature", { status: 401 });
        }

        const deliveryId = request.headers.get("x-lovable-delivery")?.trim() ?? "";
        const eventName = request.headers.get("x-lovable-event")?.trim() ?? "";
        if (!deliveryId || !eventName) {
          return new Response("Missing X-Lovable-Delivery or X-Lovable-Event header", {
            status: 400,
          });
        }

        let payload: Json;
        try {
          payload = JSON.parse(verifiedBody) as Json;
        } catch {
          return new Response("Invalid JSON payload", { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { processWebhookEventRow, recoverPendingWebhookEvents } = await import(
          "@/lib/whatsapp.server"
        );

        const { data: existing, error: lookupErr } = await supabaseAdmin
          .from("whatsapp_webhook_events")
          .select("id, event, payload, processed_at, attempt_count")
          .eq("delivery_id", deliveryId)
          .maybeSingle();

        if (lookupErr) {
          console.error("Webhook lookup failed:", lookupErr.message);
          return new Response("Inbox lookup failed", { status: 500 });
        }

        let rowToProcess = existing;

        if (!rowToProcess) {
          const { data: inserted, error: insertErr } = await supabaseAdmin
            .from("whatsapp_webhook_events")
            .insert({
              delivery_id: deliveryId,
              event: eventName,
              payload,
            })
            .select("id, event, payload, processed_at, attempt_count")
            .single();

          if (insertErr) {
            console.error("Webhook persist failed:", insertErr.message);
            return new Response("Inbox persist failed", { status: 500 });
          }
          rowToProcess = inserted;
        } else if (rowToProcess.processed_at) {
          await recoverPendingWebhookEvents().catch(() => 0);
          return Response.json({ ok: true, duplicate: true });
        }

        const result = await processWebhookEventRow({
          id: rowToProcess.id,
          event: rowToProcess.event,
          payload: rowToProcess.payload,
          attempt_count: rowToProcess.attempt_count,
        });

        await recoverPendingWebhookEvents().catch(() => 0);

        if (!result.completed && !result.deferred) {
          return new Response(result.error ?? "Webhook processing failed", { status: 500 });
        }

        return Response.json({
          ok: true,
          deferred: result.deferred,
        });
      },
    },
  },
});