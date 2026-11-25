-- Ayuda Scarlett. Esquema aditivo, permisos explícitos y auditoría.
-- Ninguna operación destructiva queda habilitada por defecto.
CREATE TABLE IF NOT EXISTS public.assistant_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ai_enabled boolean NOT NULL DEFAULT false,
  voice_enabled boolean NOT NULL DEFAULT true,
  reports_enabled boolean NOT NULL DEFAULT true,
  allow_credit_adjustment boolean NOT NULL DEFAULT false,
  allow_product_archive boolean NOT NULL DEFAULT false,
  daily_question_limit integer NOT NULL DEFAULT 20 CHECK (daily_question_limit BETWEEN 1 AND 200),
  monthly_question_limit integer NOT NULL DEFAULT 300 CHECK (monthly_question_limit BETWEEN 1 AND 5000),
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.assistant_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.assistant_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  kind text NOT NULL CHECK (kind IN ('issue','improvement','question')),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 4 AND 160),
  description text NOT NULL CHECK (length(trim(description)) BETWEEN 10 AND 3000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','reviewing','resolved')),
  developer_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS assistant_reports_status_date ON public.assistant_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS assistant_reports_author_date ON public.assistant_reports(created_by, created_at DESC);

CREATE TABLE IF NOT EXISTS public.assistant_ai_usage (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assistant_ai_usage_date ON public.assistant_ai_usage(used_at, user_id);

CREATE TABLE IF NOT EXISTS public.assistant_admin_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES public.profiles(id),
  action_type text NOT NULL CHECK (action_type IN ('credit_balance_adjustment','product_archive')),
  target_id uuid NOT NULL,
  before_data jsonb NOT NULL,
  after_data jsonb NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assistant_admin_audit_date ON public.assistant_admin_audit(created_at DESC);

ALTER TABLE public.assistant_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_admin_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_settings,public.assistant_reports,public.assistant_ai_usage,public.assistant_admin_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE ON public.assistant_settings TO authenticated;
GRANT SELECT,INSERT,UPDATE ON public.assistant_reports TO authenticated;
GRANT SELECT ON public.assistant_ai_usage TO authenticated;
GRANT SELECT ON public.assistant_admin_audit TO authenticated;

DROP POLICY IF EXISTS assistant_settings_read ON public.assistant_settings;
CREATE POLICY assistant_settings_read ON public.assistant_settings FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS assistant_settings_admin_update ON public.assistant_settings;
CREATE POLICY assistant_settings_admin_update ON public.assistant_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS assistant_reports_read ON public.assistant_reports;
CREATE POLICY assistant_reports_read ON public.assistant_reports FOR SELECT TO authenticated
  USING (created_by=auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS assistant_reports_insert ON public.assistant_reports;
CREATE POLICY assistant_reports_insert ON public.assistant_reports FOR INSERT TO authenticated
  WITH CHECK (created_by=auth.uid() AND status='new' AND developer_notes IS NULL AND resolved_at IS NULL);
DROP POLICY IF EXISTS assistant_reports_admin_update ON public.assistant_reports;
CREATE POLICY assistant_reports_admin_update ON public.assistant_reports FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS assistant_ai_usage_read ON public.assistant_ai_usage;
CREATE POLICY assistant_ai_usage_read ON public.assistant_ai_usage FOR SELECT TO authenticated
  USING (user_id=auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS assistant_audit_admin_read ON public.assistant_admin_audit;
CREATE POLICY assistant_audit_admin_read ON public.assistant_admin_audit FOR SELECT TO authenticated
  USING (public.is_admin());

-- Proteger la asignación de admin existente. Anteriormente un usuario podía
-- editar su propio perfil; el rol NO debe ser autoasignable.
CREATE OR REPLACE FUNCTION public.assistant_protect_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
      AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo la administración puede modificar roles o activar usuarios';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS assistant_profile_privilege_guard ON public.profiles;
CREATE TRIGGER assistant_profile_privilege_guard BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.assistant_protect_profile_privileges();
REVOKE ALL ON FUNCTION public.assistant_protect_profile_privileges() FROM PUBLIC,anon,authenticated;

-- Cuotas atómicas en servidor: ningún usuario puede autoincrementar o modificar
-- las estadísticas, incluso al enviar peticiones simultáneas.
CREATE OR REPLACE FUNCTION public.assistant_reserve_question()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  settings public.assistant_settings%ROWTYPE;
  today_count integer;
  month_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id=auth.uid() AND is_active) THEN
    RETURN false;
  END IF;
  SELECT * INTO settings FROM public.assistant_settings WHERE id=1 FOR UPDATE;
  IF NOT settings.ai_enabled THEN RETURN false; END IF;
  SELECT count(*) INTO today_count FROM public.assistant_ai_usage
    WHERE used_at >= date_trunc('day', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City'
      AND used_at < (date_trunc('day', now() AT TIME ZONE 'America/Mexico_City') + interval '1 day') AT TIME ZONE 'America/Mexico_City';
  SELECT count(*) INTO month_count FROM public.assistant_ai_usage
    WHERE used_at >= date_trunc('month', now() AT TIME ZONE 'America/Mexico_City') AT TIME ZONE 'America/Mexico_City'
      AND used_at < (date_trunc('month', now() AT TIME ZONE 'America/Mexico_City') + interval '1 month') AT TIME ZONE 'America/Mexico_City';
  IF today_count >= settings.daily_question_limit OR month_count >= settings.monthly_question_limit THEN
    RETURN false;
  END IF;
  INSERT INTO public.assistant_ai_usage(user_id) VALUES (auth.uid());
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.assistant_reserve_question() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.assistant_reserve_question() TO authenticated;

-- Ajustes: operador admin autenticado + permiso explícito + confirmación literal
-- + verificación optimista del saldo; se conservan las reglas total - paid = balance.
CREATE OR REPLACE FUNCTION public.assistant_adjust_credit_balance(
  p_credit_id uuid,
  p_new_balance numeric,
  p_expected_balance numeric,
  p_reason text,
  p_confirmation text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  cr public.credits%ROWTYPE;
  difference numeric;
  new_subtotal numeric;
  new_discount numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo la administración puede modificar saldos';
  END IF;
  IF NOT (SELECT allow_credit_adjustment FROM public.assistant_settings WHERE id=1) THEN
    RAISE EXCEPTION 'Los ajustes mediante Ayuda Scarlett están desactivados';
  END IF;
  IF p_confirmation IS DISTINCT FROM 'CONFIRMAR AJUSTE' OR
    length(trim(coalesce(p_reason,''))) < 10 OR
    p_new_balance IS NULL OR p_expected_balance IS NULL OR
    p_new_balance<0 OR p_new_balance>1000000 OR p_new_balance<>round(p_new_balance,2) THEN
    RAISE EXCEPTION 'Confirmación, motivo o importe inválidos';
  END IF;
  SELECT * INTO cr FROM public.credits WHERE id=p_credit_id FOR UPDATE;
  IF NOT FOUND OR cr.status='cancelled' THEN
    RAISE EXCEPTION 'Crédito no encontrado o cancelado';
  END IF;
  IF cr.balance<>p_expected_balance THEN
    RAISE EXCEPTION 'El saldo cambió desde la vista previa. Actualiza antes de confirmar';
  END IF;
  IF cr.balance=p_new_balance THEN RAISE EXCEPTION 'No hay cambio de saldo'; END IF;
  difference := p_new_balance-cr.balance;
  IF difference>0 THEN
    new_subtotal:=cr.subtotal+difference;
    new_discount:=cr.discount;
  ELSE
    new_subtotal:=cr.subtotal;
    new_discount:=cr.discount-difference;
  END IF;
  -- Ajustes históricos quedan auditados, sin tocar los abonos registrados.
  UPDATE public.credits SET
    subtotal=new_subtotal, discount=new_discount,
    total=new_subtotal-new_discount,
    balance=p_new_balance,
    status=CASE WHEN p_new_balance=0 THEN 'paid' ELSE 'active' END,
    paid_at=CASE WHEN p_new_balance=0 THEN coalesce(paid_at,now()) ELSE NULL END,
    notes=concat_ws(E'\n',cr.notes,'[Ajuste administrativo] ',trim(p_reason))
  WHERE id=cr.id;
  INSERT INTO public.assistant_admin_audit(actor_id,action_type,target_id,before_data,after_data,reason)
  VALUES(auth.uid(),'credit_balance_adjustment',cr.id,
    jsonb_build_object('subtotal',cr.subtotal,'discount',cr.discount,'total',cr.total,'paid',cr.paid,'balance',cr.balance,'status',cr.status),
    jsonb_build_object('subtotal',new_subtotal,'discount',new_discount,'total',new_subtotal-new_discount,'paid',cr.paid,'balance',p_new_balance),
    trim(p_reason));
  RETURN jsonb_build_object('success',true,'new_balance',p_new_balance,'previous_balance',cr.balance);
END;
$$;
REVOKE ALL ON FUNCTION public.assistant_adjust_credit_balance(uuid,numeric,numeric,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.assistant_adjust_credit_balance(uuid,numeric,numeric,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.assistant_archive_product(
  p_product_id uuid,
  p_expected_active boolean,
  p_reason text,
  p_confirmation text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE p public.products%ROWTYPE; n integer;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo la administración puede archivar productos';
  END IF;
  IF NOT (SELECT allow_product_archive FROM public.assistant_settings WHERE id=1) THEN
    RAISE EXCEPTION 'Archivar productos desde Ayuda Scarlett está desactivado';
  END IF;
  IF p_confirmation IS DISTINCT FROM 'ARCHIVAR PRODUCTO' OR
    length(trim(coalesce(p_reason,'')))<10 OR p_expected_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Confirmación o motivo inválidos';
  END IF;
  SELECT * INTO p FROM public.products WHERE id=p_product_id FOR UPDATE;
  IF NOT FOUND OR p.is_active IS DISTINCT FROM p_expected_active THEN
    RAISE EXCEPTION 'El producto cambió desde la vista previa o ya está archivado';
  END IF;
  SELECT count(*) INTO n FROM public.product_variants WHERE product_id=p.id AND is_active;
  UPDATE public.product_variants SET is_active=false WHERE product_id=p.id;
  UPDATE public.products SET is_active=false WHERE id=p.id;
  INSERT INTO public.assistant_admin_audit(actor_id,action_type,target_id,before_data,after_data,reason)
  VALUES(auth.uid(),'product_archive',p.id,
    jsonb_build_object('name',p.name,'active',true,'active_variants',n),
    jsonb_build_object('name',p.name,'active',false,'active_variants',0),
    trim(p_reason));
  RETURN jsonb_build_object('success',true,'archived_variants',n);
END;
$$;
REVOKE ALL ON FUNCTION public.assistant_archive_product(uuid,boolean,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.assistant_archive_product(uuid,boolean,text,text) TO authenticated;
