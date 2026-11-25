-- Ayuda Scarlett: historial privado reutilizable, limites conservadores y accesos de los dos usuarios existentes.
-- Migracion aditiva: no modifica ventas, abonos ni inventario.
CREATE TABLE IF NOT EXISTS public.assistant_chat_memory (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 question_key text NOT NULL CHECK (length(question_key)=64),
 question text NOT NULL CHECK (length(question) BETWEEN 2 AND 1800),
 answer text NOT NULL CHECK (length(answer) BETWEEN 1 AND 3500),
 mode text NOT NULL CHECK (mode IN ('guide','ai')),
 cached_hits integer NOT NULL DEFAULT 0 CHECK (cached_hits >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,question_key)
);
CREATE INDEX IF NOT EXISTS assistant_chat_memory_recent_idx
 ON public.assistant_chat_memory(user_id,updated_at DESC);
ALTER TABLE public.assistant_chat_memory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_chat_memory FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.assistant_chat_memory TO authenticated;
DROP POLICY IF EXISTS assistant_chat_memory_read_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_read_own ON public.assistant_chat_memory
 FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS assistant_chat_memory_insert_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_insert_own ON public.assistant_chat_memory
 FOR INSERT TO authenticated WITH CHECK (user_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS assistant_chat_memory_update_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_update_own ON public.assistant_chat_memory
 FOR UPDATE TO authenticated
 USING (user_id=(SELECT auth.uid()))
 WITH CHECK (user_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS assistant_chat_memory_delete_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_delete_own ON public.assistant_chat_memory
 FOR DELETE TO authenticated USING (user_id=(SELECT auth.uid()));

ALTER TABLE public.assistant_settings
  ADD COLUMN IF NOT EXISTS max_output_tokens integer NOT NULL DEFAULT 250
  CHECK (max_output_tokens BETWEEN 120 AND 450);

-- Dos cuentas autenticadas y activas existentes, segun confirmacion del titular.
-- Nunca aplicar este acceso automaticamente a cuentas futuras.
CREATE OR REPLACE FUNCTION public.assistant_protect_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF current_user='postgres' AND auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active)
      AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo la administracion puede modificar roles o activar usuarios';
  END IF;
  RETURN NEW;
END;
$$;
DO $$
BEGIN
  IF (SELECT count(*) FROM auth.users) <> 2
   OR (SELECT count(*) FROM public.profiles WHERE is_active) <> 2
   OR (SELECT count(*) FROM public.profiles WHERE role='cashier' AND is_active) <> 2
  THEN
    RAISE EXCEPTION 'No se modificaron roles: el conjunto de cuentas ya no coincide con las dos cuentas verificadas';
  END IF;
  UPDATE public.profiles SET role='admin' WHERE role='cashier' AND is_active;
END;
$$;

-- Los comandos siguen requiriendo rol admin, permisos, motivo y confirmacion
-- en cada ejecucion. Nunca se habilita ejecucion directa desde el modelo.
UPDATE public.assistant_settings SET
  allow_credit_adjustment=true,
  allow_product_archive=true,
  daily_question_limit=10,
  monthly_question_limit=100,
  max_output_tokens=250,
  updated_at=now()
WHERE id=1;
