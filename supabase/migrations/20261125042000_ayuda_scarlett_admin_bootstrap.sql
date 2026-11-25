-- Permite a un operador SQL de confianza designar la primera administradora,
-- manteniendo bloqueada la elevación de permisos desde una sesión del POS.
CREATE OR REPLACE FUNCTION public.assistant_protect_profile_privileges()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    -- Los cambios desde SQL Editor por el propietario de la base o el servicio
    -- autorizado son operaciones administrativas, no solicitudes de un cajero.
    IF current_user IN ('postgres','supabase_admin','service_role') THEN
      RETURN NEW;
    END IF;
    IF auth.uid() IS NULL OR NOT public.is_admin() THEN
      RAISE EXCEPTION 'Solo la administración puede modificar roles o activar usuarios';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.assistant_protect_profile_privileges() FROM PUBLIC,anon,authenticated;
