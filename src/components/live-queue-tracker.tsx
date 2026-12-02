import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, Clock, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getLiveQueueStatus } from "@/lib/queue.functions";
import { calculateEstimatedWaitMinutes } from "@/lib/queue";
import { Skeleton } from "@/components/ui/skeleton";

export function LiveQueueTracker({ tokenNumber }: { tokenNumber?: number | undefined }) {
  const queryClient = useQueryClient();
  const fetchStatus = useServerFn(getLiveQueueStatus);

  const queryKey = ["live-queue-status", tokenNumber ?? null];
  const statusQuery = useQuery({
    queryKey,
    queryFn: () =>
      fetchStatus({
        data: tokenNumber ? { tokenNumber } : {},
      }),
    staleTime: 10_000,
  });

  useEffect(() => {
    const channel = supabase
      .channel(`clinic-status-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "clinic_status",
          filter: "id=eq.1",
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["live-queue-status"] });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const data = statusQuery.data;
  const patientsAhead = data?.ticket ? data.ticket.patientsAhead : (data?.waitingCount ?? 0);
  const avgMinutes = data?.avgMinutesPerPatient ?? 15;
  const estimatedWait = calculateEstimatedWaitMinutes(patientsAhead, avgMinutes);

  return (
    <section className="rounded-lg border bg-card p-6" aria-label="Live Clinic Status">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <div>
          <h2 className="font-serif text-xl font-semibold text-foreground">Live Clinic Status</h2>
          <p className="text-xs text-muted-foreground">
            Updates automatically when the doctor calls the next token.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
          <Activity className="h-3.5 w-3.5 text-primary" />
          Live
        </span>
      </div>

      {statusQuery.isPending ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : statusQuery.isError || !data ? (
        <p className="mt-4 text-sm text-destructive">
          Unable to load live queue status right now.
        </p>
      ) : (
        <>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-md border bg-background p-4">
              <div className="text-xs font-medium text-muted-foreground">
                Currently in Consultation
              </div>
              <div className="mt-1 font-mono text-3xl font-semibold text-primary">
                {data.activeToken > 0 ? `#${data.activeToken}` : "—"}
              </div>
            </div>

            <div className="rounded-md border bg-background p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users className="h-3.5 w-3.5 text-primary" />
                {data.ticket ? "Patients Ahead of You" : "Patients Waiting"}
              </div>
              <div className="mt-1 font-mono text-3xl font-semibold text-foreground">
                {patientsAhead}
              </div>
            </div>

            <div className="rounded-md border bg-background p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" />
                Estimated Wait Time
              </div>
              <div className="mt-1 font-mono text-3xl font-semibold text-foreground">
                {estimatedWait} <span className="text-sm font-normal text-muted-foreground">min</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                ~{avgMinutes} min per patient
              </p>
            </div>
          </div>

          {data.ticket && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border bg-accent/40 px-4 py-3 text-sm">
              <span>
                Your Token:{" "}
                <strong className="font-mono text-base text-foreground">
                  #{data.ticket.tokenNumber}
                </strong>
              </span>
              <span className="font-medium capitalize text-primary">
                {data.ticket.status === "in_consultation"
                  ? "Your turn now — please enter"
                  : data.ticket.status === "completed"
                    ? "Consultation completed"
                    : data.ticket.status === "cancelled"
                      ? "Token cancelled"
                      : patientsAhead <= 1
                        ? "You are next — please be ready"
                        : "Waiting in queue"}
              </span>
            </div>
          )}
        </>
      )}
    </section>
  );
}