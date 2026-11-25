-- Cambio de prenda en apartados, preparado para revisión.
-- IMPORTANTE: ejecutar esta migración ANTES de publicar el frontend.
-- No reescribe abonos/anticipos históricos; la operación completa es atómica.

CREATE TABLE IF NOT EXISTS public.layaway_item_exchanges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  layaway_id uuid NOT NULL REFERENCES public.layaways(id) ON DELETE RESTRICT,
  operation_key uuid NOT NULL UNIQUE,
  performed_by uuid NOT NULL REFERENCES public.profiles(id),
  old_item_id uuid NOT NULL,
  new_item_id uuid NOT NULL,
  old_variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  new_variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  old_description text NOT NULL,
  new_description text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  old_unit_price numeric(12,2) NOT NULL,
  new_unit_price numeric(12,2) NOT NULL,
  previous_total numeric(12,2) NOT NULL,
  new_total numeric(12,2) NOT NULL,
  paid_unchanged numeric(12,2) NOT NULL,
  previous_balance numeric(12,2) NOT NULL,
  new_balance numeric(12,2) NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS layaway_item_exchanges_layaway_idx
 ON public.layaway_item_exchanges (layaway_id, created_at DESC);

ALTER TABLE public.layaway_item_exchanges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.layaway_item_exchanges FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.layaway_item_exchanges TO authenticated;
DROP POLICY IF EXISTS layaway_item_exchanges_admin_read ON public.layaway_item_exchanges;
CREATE POLICY layaway_item_exchanges_admin_read
 ON public.layaway_item_exchanges FOR SELECT TO authenticated
 USING (
   EXISTS (
     SELECT 1 FROM public.profiles pr
     WHERE pr.id=(select auth.uid()) AND pr.is_active AND pr.role='admin'
   )
 );

CREATE OR REPLACE FUNCTION public.exchange_layaway_item(
  p_layaway_id uuid,
  p_old_item_id uuid,
  p_new_variant_id uuid,
  p_quantity integer,
  p_expected_total numeric,
  p_expected_paid numeric,
  p_expected_old_quantity integer,
  p_expected_new_unit_price numeric,
  p_reason text,
  p_operation_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_layaway public.layaways%ROWTYPE;
  v_old_item public.layaway_items%ROWTYPE;
  v_new_variant record;
  v_old_stock integer;
  v_lock_id uuid;
  v_old_amount numeric(12,2);
  v_new_amount numeric(12,2);
  v_new_subtotal numeric(12,2);
  v_new_total numeric(12,2);
  v_new_balance numeric(12,2);
  v_new_item_id uuid;
  v_new_status text;
  v_existing public.layaway_item_exchanges%ROWTYPE;
  v_product_name text;
  v_variant_description text;
  v_payment_total numeric(12,2);
  v_items_subtotal numeric(12,2);
BEGIN
  IF v_actor IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id=v_actor AND p.is_active AND p.role='admin'
  ) THEN
    RAISE EXCEPTION 'No tienes permisos para cambiar prendas';
  END IF;

  IF p_operation_key IS NULL OR p_layaway_id IS NULL OR p_old_item_id IS NULL
     OR p_new_variant_id IS NULL OR p_quantity IS NULL OR p_quantity <= 0
     OR p_expected_total IS NULL OR p_expected_paid IS NULL
     OR p_expected_old_quantity IS NULL OR p_expected_new_unit_price IS NULL THEN
    RAISE EXCEPTION 'Faltan datos obligatorios para cambiar la prenda';
  END IF;
  IF length(trim(coalesce(p_reason,''))) < 5 OR length(p_reason) > 500 THEN
    RAISE EXCEPTION 'Explica el motivo del cambio (5 a 500 caracteres)';
  END IF;

  -- Bloquea la clave de esta petición para evitar dobles cambios con doble clic
  -- o reintentos de una solicitud cuyo resultado no llegó al navegador.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_operation_key::text, 0)
  );
  SELECT * INTO v_existing FROM public.layaway_item_exchanges
   WHERE operation_key=p_operation_key;
  IF FOUND THEN
    IF v_existing.layaway_id <> p_layaway_id OR
       v_existing.old_item_id <> p_old_item_id OR
       v_existing.new_variant_id <> p_new_variant_id OR
       v_existing.quantity <> p_quantity THEN
      RAISE EXCEPTION 'La solicitud de cambio ya se utilizó con otros datos';
    END IF;
    RETURN jsonb_build_object(
      'success', true, 'duplicate', true,
      'layaway_id', v_existing.layaway_id,
      'new_total', v_existing.new_total,
      'new_balance', v_existing.new_balance,
      'paid', v_existing.paid_unchanged
    );
  END IF;

  -- Primero el apartado y luego sus variantes, siempre en orden estable.
  SELECT * INTO v_layaway FROM public.layaways
    WHERE id=p_layaway_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No se encontró el apartado'; END IF;
  IF v_layaway.status NOT IN ('active','paid') THEN
    RAISE EXCEPTION 'Solo puedes cambiar prendas en apartados no entregados ni cancelados';
  END IF;
  IF v_layaway.total <> p_expected_total OR v_layaway.paid <> p_expected_paid THEN
    RAISE EXCEPTION 'El apartado cambió desde que lo abriste. Actualiza la página antes de confirmar';
  END IF;
  IF abs(v_layaway.total - v_layaway.paid - v_layaway.balance) > 0.01 THEN
    RAISE EXCEPTION 'El apartado presenta una diferencia contable. Revísala antes de cambiar prendas';
  END IF;

  SELECT * INTO v_old_item FROM public.layaway_items
    WHERE id=p_old_item_id AND layaway_id=p_layaway_id FOR UPDATE;
  IF NOT FOUND OR v_old_item.variant_id IS NULL THEN
    RAISE EXCEPTION 'La prenda original ya no está disponible para un cambio automático';
  END IF;
  IF v_old_item.quantity <> p_expected_old_quantity THEN
    RAISE EXCEPTION 'La cantidad de la prenda original cambió. Actualiza la página';
  END IF;
  IF p_quantity > v_old_item.quantity THEN
    RAISE EXCEPTION 'No puedes cambiar más unidades de las que están apartadas';
  END IF;
  IF p_new_variant_id = v_old_item.variant_id THEN
    RAISE EXCEPTION 'Selecciona una prenda diferente';
  END IF;
  IF abs(v_old_item.line_total - v_old_item.unit_price * v_old_item.quantity) > 0.01 THEN
    RAISE EXCEPTION 'La línea original no coincide con su importe. Revisa el apartado';
  END IF;

  SELECT COALESCE(sum(li.line_total),0) INTO v_items_subtotal
    FROM public.layaway_items li WHERE li.layaway_id=p_layaway_id;
  IF abs(v_items_subtotal-v_layaway.subtotal)>0.01 THEN
    RAISE EXCEPTION 'El subtotal no coincide con las prendas apartadas. No se realizaron cambios';
  END IF;
  SELECT COALESCE(sum(pay.amount),0) INTO v_payment_total
    FROM public.layaway_payments pay WHERE pay.layaway_id=p_layaway_id;
  IF abs(v_payment_total-v_layaway.paid)>0.01 THEN
    RAISE EXCEPTION 'Los abonos no coinciden con el total pagado. No se realizaron cambios';
  END IF;

  FOR v_lock_id IN
    SELECT v.id FROM public.product_variants v
     WHERE v.id IN (v_old_item.variant_id,p_new_variant_id)
     ORDER BY v.id FOR UPDATE
  LOOP
    NULL;
  END LOOP;
  SELECT v.stock INTO v_old_stock FROM public.product_variants v
    WHERE v.id=v_old_item.variant_id;
  IF v_old_stock IS NULL THEN
    RAISE EXCEPTION 'No se encontró el inventario de la prenda anterior';
  END IF;
  SELECT v.id,v.sku,v.size,v.color,v.price,v.stock,v.is_active,
         p.name AS product_name,p.is_active AS product_active
    INTO v_new_variant
    FROM public.product_variants v
    JOIN public.products p ON p.id=v.product_id
    WHERE v.id=p_new_variant_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La nueva prenda ya no existe en el catálogo';
  END IF;
  IF NOT v_new_variant.is_active OR NOT v_new_variant.product_active THEN
    RAISE EXCEPTION 'La nueva prenda no está activa en el catálogo';
  END IF;
  IF v_new_variant.stock < p_quantity THEN
    RAISE EXCEPTION 'No hay existencias suficientes para la nueva prenda (disponibles: %)',v_new_variant.stock;
  END IF;
  IF v_new_variant.price <> p_expected_new_unit_price THEN
    RAISE EXCEPTION 'El precio de la nueva prenda cambió. Actualiza antes de confirmar';
  END IF;

  v_old_amount := round(v_old_item.unit_price*p_quantity,2);
  v_new_amount := round(v_new_variant.price*p_quantity,2);
  v_new_subtotal := round(v_layaway.subtotal-v_old_amount+v_new_amount,2);
  IF v_new_subtotal < v_layaway.discount THEN
    RAISE EXCEPTION 'El descuento es mayor que el importe de las prendas nuevas';
  END IF;
  v_new_total := v_new_subtotal-v_layaway.discount;
  v_new_balance := v_new_total-v_layaway.paid;
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'La nueva prenda cuesta menos que lo abonado (diferencia: $%). No se cambió nada. Resuelve el saldo a favor antes de continuar',
      abs(v_new_balance);
  END IF;
  v_new_status := CASE WHEN v_new_balance=0 THEN 'paid' ELSE 'active' END;
  v_product_name := v_new_variant.product_name;
  v_variant_description := pg_catalog.concat_ws(' / ',
    nullif(v_new_variant.size,''),nullif(v_new_variant.color,''));

  -- Stock de la prenda devuelta (+) y stock de la nueva reserva (-).
  UPDATE public.product_variants SET stock=stock+p_quantity
    WHERE id=v_old_item.variant_id;
  INSERT INTO public.inventory_movements(
    variant_id,movement_type,quantity,previous_stock,new_stock,
    reference_id,reason,user_id
  ) VALUES (
    v_old_item.variant_id,'return',p_quantity,v_old_stock,v_old_stock+p_quantity,
    p_layaway_id,'Cambio de prenda: devolución a inventario del apartado '||v_layaway.folio,v_actor
  );

  UPDATE public.product_variants SET stock=stock-p_quantity
    WHERE id=p_new_variant_id;
  INSERT INTO public.inventory_movements(
    variant_id,movement_type,quantity,previous_stock,new_stock,
    reference_id,reason,user_id
  ) VALUES (
    p_new_variant_id,'adjustment',-p_quantity,v_new_variant.stock,v_new_variant.stock-p_quantity,
    p_layaway_id,'Cambio de prenda: nueva reserva del apartado '||v_layaway.folio,v_actor
  );

  -- Conserva una línea anterior con la cantidad remanente si solo se cambia
  -- parte de las prendas. Si se cambia toda, elimina la línea antigua.
  IF p_quantity=v_old_item.quantity THEN
    DELETE FROM public.layaway_items WHERE id=v_old_item.id;
  ELSE
    UPDATE public.layaway_items
       SET quantity=v_old_item.quantity-p_quantity,
           line_total=round(v_old_item.unit_price*(v_old_item.quantity-p_quantity),2)
     WHERE id=v_old_item.id;
  END IF;

  INSERT INTO public.layaway_items (
    layaway_id,variant_id,product_name,variant_description,sku,
    quantity,unit_price,line_total
  ) VALUES (
    p_layaway_id,p_new_variant_id,v_product_name,v_variant_description,v_new_variant.sku,
    p_quantity,v_new_variant.price,v_new_amount
  ) RETURNING id INTO v_new_item_id;

  -- No modificar deposit, paid, ni layaway_payments.
  UPDATE public.layaways SET
    subtotal=v_new_subtotal,
    total=v_new_total,
    balance=v_new_balance,
    status=v_new_status
   WHERE id=p_layaway_id;

  INSERT INTO public.layaway_item_exchanges(
    layaway_id,operation_key,performed_by,old_item_id,new_item_id,
    old_variant_id,new_variant_id,old_description,new_description,quantity,
    old_unit_price,new_unit_price,previous_total,new_total,paid_unchanged,
    previous_balance,new_balance,reason
  ) VALUES (
    p_layaway_id,p_operation_key,v_actor,v_old_item.id,v_new_item_id,
    v_old_item.variant_id,p_new_variant_id,
    v_old_item.product_name||' · '||v_old_item.sku,
    v_product_name||' · '||v_new_variant.sku,p_quantity,
    v_old_item.unit_price,v_new_variant.price,v_layaway.total,v_new_total,
    v_layaway.paid,v_layaway.balance,v_new_balance,trim(p_reason)
  );

  RETURN jsonb_build_object(
    'success',true,
    'layaway_id',p_layaway_id,
    'new_total',v_new_total,
    'new_balance',v_new_balance,
    'paid',v_layaway.paid,
    'previous_balance',v_layaway.balance,
    'quantity',p_quantity,
    'status',v_new_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.exchange_layaway_item(
  uuid,uuid,uuid,integer,numeric,numeric,integer,numeric,text,uuid
) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.exchange_layaway_item(
  uuid,uuid,uuid,integer,numeric,numeric,integer,numeric,text,uuid
) TO authenticated;
