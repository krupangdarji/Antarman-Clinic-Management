ALTER TABLE public.clinic_setup ADD COLUMN registration_no text NOT NULL DEFAULT '';
UPDATE public.clinic_setup SET registration_no = registration_number;
COMMENT ON COLUMN public.clinic_setup.registration_number IS 'DEPRECATED: replaced by registration_no';
CREATE TABLE public.patient_visits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 patient_id integer NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
 visit_date date NOT NULL DEFAULT CURRENT_DATE,
 visit_type text NOT NULL DEFAULT 'First Visit' CHECK (visit_type IN ('First Visit','Follow-up')),
 chief_complaints text NOT NULL DEFAULT '',
 interval_history text NOT NULL DEFAULT '',
 mse_data jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(mse_data) = 'object'),
 risk_flag text NOT NULL DEFAULT 'None' CHECK (risk_flag IN ('None','Suicidal Ideation','Self-Harm','Aggression/Violence','Catatonia')),
 primary_diagnosis text NOT NULL DEFAULT '',
 secondary_diagnosis text NOT NULL DEFAULT '',
 prescriptions jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(prescriptions) = 'array'),
 lab_notes text NOT NULL DEFAULT '',
 next_followup_date date,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_visits TO authenticated;
GRANT ALL ON public.patient_visits TO service_role;
ALTER TABLE public.patient_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Clinic staff view visits" ON public.patient_visits FOR SELECT TO authenticated USING ((select public.is_clinic_staff((select auth.uid()))));
CREATE POLICY "Clinic staff record visits" ON public.patient_visits FOR INSERT TO authenticated WITH CHECK ((select public.is_clinic_staff((select auth.uid()))));
CREATE POLICY "Clinic staff update current first visit" ON public.patient_visits FOR UPDATE TO authenticated USING ((select public.is_clinic_staff((select auth.uid()))) AND visit_type = 'First Visit') WITH CHECK ((select public.is_clinic_staff((select auth.uid()))) AND visit_type = 'First Visit');
CREATE POLICY "Clinic staff delete visits" ON public.patient_visits FOR DELETE TO authenticated USING ((select public.is_clinic_staff((select auth.uid()))));
CREATE INDEX patient_visits_patient_date_idx ON public.patient_visits(patient_id, visit_date DESC, created_at DESC);
CREATE INDEX patient_visits_date_idx ON public.patient_visits(visit_date);
INSERT INTO public.patient_visits(patient_id,visit_date,chief_complaints,interval_history,mse_data,risk_flag,primary_diagnosis,secondary_diagnosis,prescriptions,lab_notes,next_followup_date)
SELECT p.id,p.visit_date,p.clinical_data,'',p.mental_status_exam,p.risk_flag,p.primary_diagnosis,p.secondary_diagnosis,
coalesce((select jsonb_agg(to_jsonb(r) ORDER BY r.created_at) from public.prescriptions r where r.patient_id=p.id),'[]'),
coalesce((select string_agg(l.lab || CASE WHEN l.result <> '' THEN ': ' || l.result ELSE '' END, E'\n') from public.labs l where l.patient_id=p.id),''),p.next_followup_date FROM public.patients p;
CREATE FUNCTION public.sync_initial_visit() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  INSERT INTO public.patient_visits(patient_id,visit_date,chief_complaints,mse_data,risk_flag,primary_diagnosis,secondary_diagnosis,next_followup_date)
  VALUES(NEW.id,NEW.visit_date,NEW.clinical_data,NEW.mental_status_exam,NEW.risk_flag,NEW.primary_diagnosis,NEW.secondary_diagnosis,NEW.next_followup_date);
 ELSIF NOT EXISTS(select 1 from public.patient_visits where patient_id=NEW.id and visit_type='Follow-up') THEN
  UPDATE public.patient_visits SET visit_date=NEW.visit_date,chief_complaints=NEW.clinical_data,mse_data=NEW.mental_status_exam,risk_flag=NEW.risk_flag,primary_diagnosis=NEW.primary_diagnosis,secondary_diagnosis=NEW.secondary_diagnosis,next_followup_date=NEW.next_followup_date WHERE patient_id=NEW.id AND visit_type='First Visit';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER sync_initial_patient_visit AFTER INSERT OR UPDATE ON public.patients FOR EACH ROW EXECUTE FUNCTION public.sync_initial_visit();
CREATE FUNCTION public.sync_initial_visit_items() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE pid integer;
BEGIN
 IF TG_OP='DELETE' THEN pid=OLD.patient_id; ELSE pid=NEW.patient_id; END IF;
 IF NOT EXISTS(select 1 from public.patient_visits where patient_id=pid and visit_type='Follow-up') THEN
  UPDATE public.patient_visits SET prescriptions=coalesce((select jsonb_agg(to_jsonb(r) ORDER BY r.created_at) from public.prescriptions r where r.patient_id=pid),'[]'),
  lab_notes=coalesce((select string_agg(l.lab || CASE WHEN l.result <> '' THEN ': ' || l.result ELSE '' END,E'\n') from public.labs l where l.patient_id=pid),'')
  WHERE patient_id=pid AND visit_type='First Visit';
 END IF;
 RETURN NULL;
END; $$;
CREATE TRIGGER sync_first_visit_prescriptions AFTER INSERT OR UPDATE OR DELETE ON public.prescriptions FOR EACH ROW EXECUTE FUNCTION public.sync_initial_visit_items();
CREATE TRIGGER sync_first_visit_labs AFTER INSERT OR UPDATE OR DELETE ON public.labs FOR EACH ROW EXECUTE FUNCTION public.sync_initial_visit_items();
CREATE FUNCTION public.project_latest_patient_visit() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.visit_type='Follow-up' AND NOT EXISTS(select 1 from public.patient_visits WHERE patient_id=NEW.patient_id AND (visit_date,created_at,id) > (NEW.visit_date,NEW.created_at,NEW.id)) THEN
  UPDATE public.patients SET visit_date=NEW.visit_date,clinical_data=concat_ws(E'\n',nullif(NEW.chief_complaints,''),nullif(NEW.interval_history,'')),mental_status_exam=NEW.mse_data,risk_flag=NEW.risk_flag,primary_diagnosis=NEW.primary_diagnosis,secondary_diagnosis=NEW.secondary_diagnosis,next_followup_date=NEW.next_followup_date WHERE id=NEW.patient_id;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER project_latest_visit AFTER INSERT ON public.patient_visits FOR EACH ROW EXECUTE FUNCTION public.project_latest_patient_visit();
CREATE FUNCTION public.protect_visit_history() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF OLD.visit_type='Follow-up' OR EXISTS(select 1 from public.patient_visits WHERE patient_id=OLD.patient_id AND visit_type='Follow-up') THEN RAISE EXCEPTION 'Past visit history cannot be overwritten'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER protect_past_visit BEFORE UPDATE ON public.patient_visits FOR EACH ROW EXECUTE FUNCTION public.protect_visit_history();