CREATE TABLE IF NOT EXISTS public.clinic_status (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  queue_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  active_token integer NOT NULL DEFAULT 0 CHECK (active_token >= 0),
  avg_minutes_per_patient integer NOT NULL DEFAULT 15 CHECK (avg_minutes_per_patient BETWEEN 1 AND 120),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.clinic_status TO anon, authenticated;
GRANT INSERT, UPDATE ON public.clinic_status TO authenticated;
GRANT ALL ON public.clinic_status TO service_role;

ALTER TABLE public.clinic_status ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view live clinic queue status" ON public.clinic_status;
CREATE POLICY "Anyone can view live clinic queue status"
  ON public.clinic_status FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Clinic staff can insert clinic status" ON public.clinic_status;
CREATE POLICY "Clinic staff can insert clinic status"
  ON public.clinic_status FOR INSERT
  TO authenticated
  WITH CHECK (public.is_clinic_staff(auth.uid()));

DROP POLICY IF EXISTS "Clinic staff can update clinic status" ON public.clinic_status;
CREATE POLICY "Clinic staff can update clinic status"
  ON public.clinic_status FOR UPDATE
  TO authenticated
  USING (public.is_clinic_staff(auth.uid()))
  WITH CHECK (public.is_clinic_staff(auth.uid()));

INSERT INTO public.clinic_status (id, queue_date, active_token, avg_minutes_per_patient)
VALUES (1, (now() AT TIME ZONE 'Asia/Kolkata')::date, 0, 15)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'clinic_status'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.clinic_status;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_date date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date),
  token_number integer NOT NULL CHECK (token_number > 0),
  patient_name text NOT NULL CHECK (length(btrim(patient_name)) > 0),
  whatsapp_number text NOT NULL CHECK (whatsapp_number ~ '^91[6-9][0-9]{9}$'),
  patient_id integer REFERENCES public.patients(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'in_consultation', 'completed', 'cancelled')),
  alert_15m_sent boolean NOT NULL DEFAULT false,
  followup_date date,
  followup_sent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (queue_date, token_number)
);

CREATE INDEX IF NOT EXISTS appointments_queue_date_status_token_idx
  ON public.appointments (queue_date, status, token_number);
CREATE INDEX IF NOT EXISTS appointments_followup_due_idx
  ON public.appointments (followup_date, followup_sent)
  WHERE followup_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS appointments_patient_id_idx
  ON public.appointments (patient_id)
  WHERE patient_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS appointments_whatsapp_idx
  ON public.appointments (whatsapp_number, queue_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointments TO authenticated;
GRANT ALL ON public.appointments TO service_role;

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clinic staff can view appointments" ON public.appointments;
CREATE POLICY "Clinic staff can view appointments"
  ON public.appointments FOR SELECT
  TO authenticated
  USING (public.is_clinic_staff(auth.uid()));

DROP POLICY IF EXISTS "Clinic staff can insert appointments" ON public.appointments;
CREATE POLICY "Clinic staff can insert appointments"
  ON public.appointments FOR INSERT
  TO authenticated
  WITH CHECK (public.is_clinic_staff(auth.uid()));

DROP POLICY IF EXISTS "Clinic staff can update appointments" ON public.appointments;
CREATE POLICY "Clinic staff can update appointments"
  ON public.appointments FOR UPDATE
  TO authenticated
  USING (public.is_clinic_staff(auth.uid()))
  WITH CHECK (public.is_clinic_staff(auth.uid()));

DROP POLICY IF EXISTS "Clinic staff can delete appointments" ON public.appointments;
CREATE POLICY "Clinic staff can delete appointments"
  ON public.appointments FOR DELETE
  TO authenticated
  USING (public.is_clinic_staff(auth.uid()));

DROP TRIGGER IF EXISTS update_appointments_updated_at ON public.appointments;
CREATE TRIGGER update_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.whatsapp_outbound_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  message_type text NOT NULL CHECK (message_type IN ('booking_confirmation', 'turn_alert_15m', 'daily_followup')),
  recipient_phone text NOT NULL,
  message_body text NOT NULL,
  provider_message_id text UNIQUE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'accepted', 'sent', 'delivered', 'read', 'failed', 'skipped_unconfigured')),
  error_message text,
  provider_errors jsonb,
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_outbound_appointment_idx
  ON public.whatsapp_outbound_messages (appointment_id, created_at DESC);

GRANT SELECT ON public.whatsapp_outbound_messages TO authenticated;
GRANT ALL ON public.whatsapp_outbound_messages TO service_role;

ALTER TABLE public.whatsapp_outbound_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clinic staff can view outbound WhatsApp messages" ON public.whatsapp_outbound_messages;
CREATE POLICY "Clinic staff can view outbound WhatsApp messages"
  ON public.whatsapp_outbound_messages FOR SELECT
  TO authenticated
  USING (public.is_clinic_staff(auth.uid()));

DROP TRIGGER IF EXISTS update_whatsapp_outbound_updated_at ON public.whatsapp_outbound_messages;
CREATE TRIGGER update_whatsapp_outbound_updated_at
  BEFORE UPDATE ON public.whatsapp_outbound_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.whatsapp_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id text NOT NULL UNIQUE,
  event text NOT NULL,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  processing_error text,
  attempt_count integer NOT NULL DEFAULT 0,
  next_retry_at timestamptz
);

CREATE INDEX IF NOT EXISTS whatsapp_webhook_events_pending_idx
  ON public.whatsapp_webhook_events (next_retry_at, received_at)
  WHERE processed_at IS NULL;

GRANT SELECT ON public.whatsapp_webhook_events TO authenticated;
GRANT ALL ON public.whatsapp_webhook_events TO service_role;

ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clinic staff can view WhatsApp webhook events" ON public.whatsapp_webhook_events;
CREATE POLICY "Clinic staff can view WhatsApp webhook events"
  ON public.whatsapp_webhook_events FOR SELECT
  TO authenticated
  USING (public.is_clinic_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.book_clinic_token(
  _patient_name text,
  _whatsapp_number text,
  _queue_date date DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date)
)
RETURNS TABLE (
  appointment_id uuid,
  token_number integer,
  queue_date date,
  active_token integer,
  avg_minutes_per_patient integer,
  patients_ahead integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next_token integer;
  v_appt_id uuid;
  v_active_token integer;
  v_avg_minutes integer;
  v_patients_ahead integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('clinic_queue_' || _queue_date::text));

  INSERT INTO public.clinic_status (id, queue_date, active_token, avg_minutes_per_patient)
  VALUES (1, _queue_date, 0, 15)
  ON CONFLICT (id) DO UPDATE
    SET queue_date = CASE
          WHEN public.clinic_status.queue_date <> _queue_date THEN _queue_date
          ELSE public.clinic_status.queue_date
        END,
        active_token = CASE
          WHEN public.clinic_status.queue_date <> _queue_date THEN 0
          ELSE public.clinic_status.active_token
        END,
        updated_at = now();

  SELECT cs.active_token, cs.avg_minutes_per_patient
  INTO v_active_token, v_avg_minutes
  FROM public.clinic_status cs
  WHERE cs.id = 1;

  SELECT COALESCE(MAX(a.token_number), 0) + 1
  INTO v_next_token
  FROM public.appointments a
  WHERE a.queue_date = _queue_date;

  INSERT INTO public.appointments (queue_date, token_number, patient_name, whatsapp_number, status)
  VALUES (_queue_date, v_next_token, btrim(_patient_name), _whatsapp_number, 'waiting')
  RETURNING id INTO v_appt_id;

  SELECT COUNT(*)::integer
  INTO v_patients_ahead
  FROM public.appointments a
  WHERE a.queue_date = _queue_date
    AND a.token_number < v_next_token
    AND a.status IN ('waiting', 'in_consultation');

  RETURN QUERY
  SELECT v_appt_id, v_next_token, _queue_date, v_active_token, v_avg_minutes, v_patients_ahead;
END;
$$;

REVOKE ALL ON FUNCTION public.book_clinic_token(text, text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.book_clinic_token(text, text, date) TO service_role;

CREATE OR REPLACE FUNCTION public.get_live_queue_summary(
  _queue_date date DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date)
)
RETURNS TABLE (
  queue_date date,
  active_token integer,
  total_tokens integer,
  waiting_count integer,
  avg_minutes_per_patient integer,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH st AS (
    SELECT
      CASE WHEN cs.queue_date = _queue_date THEN cs.active_token ELSE 0 END AS active_token,
      cs.avg_minutes_per_patient,
      cs.updated_at
    FROM public.clinic_status cs
    WHERE cs.id = 1
  ),
  agg AS (
    SELECT
      COUNT(*)::integer AS total_tokens,
      COUNT(*) FILTER (WHERE a.status = 'waiting')::integer AS waiting_count
    FROM public.appointments a
    WHERE a.queue_date = _queue_date
  )
  SELECT
    _queue_date AS queue_date,
    COALESCE((SELECT active_token FROM st), 0) AS active_token,
    COALESCE((SELECT total_tokens FROM agg), 0) AS total_tokens,
    COALESCE((SELECT waiting_count FROM agg), 0) AS waiting_count,
    COALESCE((SELECT avg_minutes_per_patient FROM st), 15) AS avg_minutes_per_patient,
    COALESCE((SELECT updated_at FROM st), now()) AS updated_at;
$$;

REVOKE ALL ON FUNCTION public.get_live_queue_summary(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_live_queue_summary(date) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_queue_ticket_status(
  _queue_date date,
  _token_number integer
)
RETURNS TABLE (
  token_number integer,
  status text,
  active_token integer,
  patients_ahead integer,
  avg_minutes_per_patient integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH st AS (
    SELECT
      CASE WHEN cs.queue_date = _queue_date THEN cs.active_token ELSE 0 END AS active_token,
      cs.avg_minutes_per_patient
    FROM public.clinic_status cs
    WHERE cs.id = 1
  )
  SELECT
    a.token_number,
    a.status,
    COALESCE((SELECT active_token FROM st), 0) AS active_token,
    (
      SELECT COUNT(*)::integer
      FROM public.appointments other
      WHERE other.queue_date = _queue_date
        AND other.token_number < a.token_number
        AND other.status IN ('waiting', 'in_consultation')
    ) AS patients_ahead,
    COALESCE((SELECT avg_minutes_per_patient FROM st), 15) AS avg_minutes_per_patient
  FROM public.appointments a
  WHERE a.queue_date = _queue_date
    AND a.token_number = _token_number
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_queue_ticket_status(date, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_queue_ticket_status(date, integer) TO anon, authenticated, service_role;