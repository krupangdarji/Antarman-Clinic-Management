ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS next_followup_date date;
CREATE INDEX IF NOT EXISTS patients_next_followup_date_idx ON public.patients(next_followup_date) WHERE next_followup_date IS NOT NULL;
CREATE OR REPLACE FUNCTION public.get_followup_summary(target_date date)
RETURNS TABLE(due_today bigint, overdue bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
 SELECT count(*) FILTER (WHERE next_followup_date = target_date),
        count(*) FILTER (WHERE next_followup_date < target_date)
 FROM public.patients
 WHERE public.is_clinic_staff(auth.uid());
$$;
REVOKE ALL ON FUNCTION public.get_followup_summary(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_followup_summary(date) TO authenticated, service_role;