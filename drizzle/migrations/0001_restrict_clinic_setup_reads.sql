DROP POLICY "Anyone can view clinic setup branding" ON public.clinic_setup;
REVOKE SELECT ON public.clinic_setup FROM anon;
CREATE POLICY "Clinic staff can view clinic setup" ON public.clinic_setup
FOR SELECT TO authenticated
USING (public.is_clinic_staff(auth.uid()));

CREATE FUNCTION public.get_clinic_branding()
RETURNS TABLE(page_title text, page_subtitle text, logo_url text, address text, appointment_no text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.page_title, s.page_subtitle, s.logo_url, s.address, s.appointment_no
  FROM public.clinic_setup AS s
  WHERE s.id = 1
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_clinic_branding() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_clinic_branding() TO anon, authenticated, service_role;