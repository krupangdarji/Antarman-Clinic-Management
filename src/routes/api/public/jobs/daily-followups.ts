import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/daily-followups")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;

        let action = "RUN_DAILY_FOLLOWUPS";
        try {
          const body = (await request.json()) as { action?: string };
          if (body?.action) action = body.action;
        } catch {
          // Allow empty body to default to RUN_DAILY_FOLLOWUPS
        }

        if (action !== "RUN_DAILY_FOLLOWUPS") {
          return Response.json({ error: "Unsupported job action" }, { status: 400 });
        }

        const { runDailyFollowups } = await import("@/lib/whatsapp.server");
        const summary = await runDailyFollowups();
        return Response.json({ ok: true, ...summary });
      },
    },
  },
});