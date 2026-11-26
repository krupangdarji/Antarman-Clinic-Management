ALTER TABLE public.patients
 ADD COLUMN informant_name text NOT NULL DEFAULT '',
 ADD COLUMN informant_relation text NOT NULL DEFAULT '',
 ADD COLUMN informant_phone text NOT NULL DEFAULT '',
 ADD COLUMN history_reliability text NOT NULL DEFAULT '',
 ADD COLUMN nominated_representative text NOT NULL DEFAULT '',
 ADD COLUMN mental_status_exam jsonb NOT NULL DEFAULT '{}'::jsonb,
 ADD COLUMN risk_flag text NOT NULL DEFAULT 'None';
ALTER TABLE public.patients ADD CONSTRAINT patients_risk_flag_check CHECK (risk_flag IN ('None','Suicidal Ideation','Self-Harm','Aggression/Violence','Catatonia'));
ALTER TABLE public.patients ADD CONSTRAINT patients_informant_relation_check CHECK (informant_relation IN ('','Spouse','Parent','Child','Sibling','Other Relative','Self'));
ALTER TABLE public.patients ADD CONSTRAINT patients_history_reliability_check CHECK (history_reliability IN ('','Good','Fair','Poor'));
ALTER TABLE public.patients ADD CONSTRAINT patients_informant_phone_check CHECK (informant_phone = '' OR informant_phone ~ '^91[6-9][0-9]{9}$');
ALTER TABLE public.prescriptions ADD COLUMN dosing_frequency text NOT NULL DEFAULT '', ADD COLUMN meal_timing text NOT NULL DEFAULT '';
ALTER TABLE public.prescriptions ADD CONSTRAINT prescriptions_frequency_check CHECK (dosing_frequency IN ('','1-0-0','0-0-1','1-0-1','1-1-1','0-0-1/2','SOS'));
ALTER TABLE public.prescriptions ADD CONSTRAINT prescriptions_meal_timing_check CHECK (meal_timing IN ('','Before Food','After Food','At Bedtime'));
ALTER TABLE public.clinic_setup ADD COLUMN doctor_qualification text NOT NULL DEFAULT 'MD Psychiatry', ADD COLUMN registration_number text NOT NULL DEFAULT '';