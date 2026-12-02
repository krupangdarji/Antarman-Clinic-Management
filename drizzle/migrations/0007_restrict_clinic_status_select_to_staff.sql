DROP POLICY IF EXISTS "Anyone can view live clinic queue status" ON public.clinic_status;

REVOKE SELECT ON public.clinic_status FROM anon;

CREATE POLICY "Clinic staff can view clinic status"
  ON public.clinic_status
  FOR SELECT
  TO authenticated
  USING ((SELECT public.is_clinic_staff((SELECT auth.uid()))));