-- Ayuda Scarlett: configuración reservada al desarrollador, voz con cupos,
-- sin alterar permisos existentes de ventas, productos o créditos.
CREATE TABLE IF NOT EXISTS public.assistant_support_owners (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- El titular del desarrollo, verificado contra las cuentas reales del POS.
INSERT INTO public.assistant_support_owners(user_id)
VALUES ('5fff54c8-27d2-4989-b2da-7f65d624c1d1'::uuid)
ON CONFLICT(user_id) DO NOTHING;

ALTER TABLE public.assistant_support_owners ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_support_owners FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.assistant_support_owners TO authenticated;
DROP POLICY IF EXISTS assistant_support_owner_read ON public.assistant_support_owners;
CREATE POLICY assistant_support_owner_read ON public.assistant_support_owners
FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.is_scarlett_support_owner()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.assistant_support_owners own
    JOIN public.profiles profile ON profile.id=own.user_id
    WHERE own.user_id=auth.uid() AND profile.role='admin' AND profile.is_active
  );
$$;
REVOKE ALL ON FUNCTION public.is_scarlett_support_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_scarlett_support_owner() TO authenticated;

-- Solo el desarrollador gestiona IA, límites, reportes y auditoría desde
-- Configuración → Ayuda Scarlett. La clienta conserva Configuración general.
DROP POLICY IF EXISTS assistant_settings_admin_update ON public.assistant_settings;
DROP POLICY IF EXISTS assistant_settings_owner_update ON public.assistant_settings;
CREATE POLICY assistant_settings_owner_update ON public.assistant_settings FOR UPDATE
  TO authenticated USING ((select public.is_scarlett_support_owner()))
  WITH CHECK ((select public.is_scarlett_support_owner()));
DROP POLICY IF EXISTS assistant_reports_read ON public.assistant_reports;
CREATE POLICY assistant_reports_read ON public.assistant_reports FOR SELECT
  TO authenticated USING (created_by=auth.uid() OR (select public.is_scarlett_support_owner()));
DROP POLICY IF EXISTS assistant_reports_admin_update ON public.assistant_reports;
CREATE POLICY assistant_reports_owner_update ON public.assistant_reports FOR UPDATE
  TO authenticated USING ((select public.is_scarlett_support_owner()))
  WITH CHECK ((select public.is_scarlett_support_owner()));
DROP POLICY IF EXISTS assistant_audit_admin_read ON public.assistant_admin_audit;
CREATE POLICY assistant_audit_owner_read ON public.assistant_admin_audit FOR SELECT
  TO authenticated USING ((select public.is_scarlett_support_owner()));

-- La voz natural opcional requiere credenciales privadas de servidor y tiene
-- cupos conservadores independientes de los límites de texto de IA.
CREATE TABLE IF NOT EXISTS public.assistant_voice_usage (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assistant_voice_usage_date_idx ON public.assistant_voice_usage (used_at DESC);
ALTER TABLE public.assistant_voice_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_voice_usage FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.assistant_voice_usage TO authenticated;
DROP POLICY IF EXISTS assistant_voice_usage_read_own ON public.assistant_voice_usage;
CREATE POLICY assistant_voice_usage_read_own ON public.assistant_voice_usage FOR SELECT
  TO authenticated USING (user_id=auth.uid() OR (select public.is_scarlett_support_owner()));

CREATE OR REPLACE FUNCTION public.assistant_reserve_voice()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  settings public.assistant_settings%ROWTYPE;
  day_count integer;
  month_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id=auth.uid() AND is_active
  ) THEN RETURN false; END IF;
  SELECT * INTO settings FROM public.assistant_settings WHERE id=1 FOR UPDATE;
  IF NOT FOUND OR NOT settings.voice_enabled THEN RETURN false; END IF;
  SELECT count(*) INTO day_count FROM public.assistant_voice_usage
    WHERE used_at >= date_trunc('day', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City'
    AND used_at < (date_trunc('day',now() AT TIME ZONE 'America/Mexico_City')+interval '1 day') AT TIME ZONE 'America/Mexico_City';
  SELECT count(*) INTO month_count FROM public.assistant_voice_usage
    WHERE used_at >= date_trunc('month', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City'
    AND used_at < (date_trunc('month',now() AT TIME ZONE 'America/Mexico_City')+interval '1 month') AT TIME ZONE 'America/Mexico_City';
  IF day_count >= 10 OR month_count >= 60 THEN RETURN false; END IF;
  INSERT INTO public.assistant_voice_usage(user_id) VALUES(auth.uid());
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.assistant_reserve_voice() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assistant_reserve_voice() TO authenticated;
