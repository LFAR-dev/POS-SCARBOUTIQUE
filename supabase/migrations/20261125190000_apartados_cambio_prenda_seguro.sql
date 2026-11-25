-- Cambio de prenda en apartados: transacción atómica, anticipo/abonos intactos.
-- Preparado para revisión. NO ejecutar hasta autorizar la publicación.
CREATE TABLE IF NOT EXISTS public.layaway_item_exchanges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  layaway_id uuid NOT NULL REFERENCES public.layaways(id) ON DELETE RESTRICT,
  old_item_id uuid NOT NULL,
  new_item_id uuid NOT NULL,
  old_variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  new_variant_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  old_product_name text NOT NULL,
  new_product_name text NOT NULL,
  old_sku text NOT NULL,
  new_sku text NOT NULL,
  old_unit_price numeric(12,2) NOT NULL,
  old_item_created_at timestamptz NOT NULL,
  new_unit_price numeric(12,2) NOT NULL,
  previous_subtotal numeric(12,2) NOT NULL,
  new_subtotal numeric(12,2) NOT NULL,
  previous_total numeric(12,2) NOT NULL,
  new_total numeric(12,2) NOT NULL,
  previous_balance numeric(12,2) NOT NULL,
  new_balance numeric(12,2) NOT NULL,
  paid_unchanged numeric(12,2) NOT NULL,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 8 AND 400),
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS layaway_item_exchanges_history_idx
  ON public.layaway_item_exchanges(layaway_id, created_at DESC);

ALTER TABLE public.layaway_item_exchanges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.layaway_item_exchanges FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.layaway_item_exchanges TO authenticated;
DROP POLICY IF EXISTS layaway_item_exchanges_admin_read ON public.layaway_item_exchanges;
CREATE POLICY layaway_item_exchanges_admin_read
 ON public.layaway_item_exchanges FOR SELECT TO authenticated
 USING (EXISTS (
   SELECT 1 FROM public.profiles profile
   WHERE profile.id = (select auth.uid()) AND profile.is_active AND profile.role = 'admin'
 ));

CREATE OR REPLACE FUNCTION public.exchange_layaway_item(
 p_layaway_id uuid,
 p_old_item_id uuid,
 p_new_variant_id uuid,
 p_quantity integer,
 p_expected_old_quantity integer,
 p_expected_old_price numeric,
 p_expected_new_price numeric,
 p_expected_total numeric,
 p_expected_paid numeric,
 p_reason text,
 p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
 v_layaway public.layaways%ROWTYPE;
 v_old_item public.layaway_items%ROWTYPE;
 v_old_variant public.product_variants%ROWTYPE;
 v_new_variant public.product_variants%ROWTYPE;
 v_new_product_name text;
 v_new_item_id uuid;
 v_old_line_total numeric(12,2);
 v_new_line_total numeric(12,2);
 v_subtotal numeric(12,2);
 v_total numeric(12,2);
 v_balance numeric(12,2);
 v_old_stock_after integer;
 v_new_stock_after integer;
 v_existing public.layaway_item_exchanges%ROWTYPE;
BEGIN
 -- NO permitir que se suplante un usuario o que un token anónimo cambie stock.
 IF auth.uid() IS NULL OR NOT EXISTS (
   SELECT 1 FROM public.profiles
   WHERE id = auth.uid() AND role = 'admin' AND is_active
 ) THEN
   RAISE EXCEPTION 'Solo una sesión administradora activa puede cambiar prendas';
 END IF;
 IF p_request_id IS NULL OR p_layaway_id IS NULL OR p_old_item_id IS NULL OR
    p_new_variant_id IS NULL OR p_quantity IS NULL OR p_quantity <= 0 OR
    p_expected_old_quantity IS NULL OR p_expected_old_price IS NULL OR
    p_expected_new_price IS NULL OR p_expected_total IS NULL OR p_expected_paid IS NULL THEN
   RAISE EXCEPTION 'Datos incompletos para el cambio';
 END IF;
 IF length(trim(coalesce(p_reason, ''))) NOT BETWEEN 8 AND 400 THEN
   RAISE EXCEPTION 'Escribe un motivo de 8 a 400 caracteres';
 END IF;

 -- Esta fila es el candado principal: abonos, cancelación y cambios de prendas
 -- se serializan para no duplicar cambios ni causar desfases de dinero.
 SELECT * INTO v_layaway FROM public.layaways
 WHERE id = p_layaway_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Apartado no encontrado'; END IF;

 SELECT * INTO v_existing FROM public.layaway_item_exchanges
 WHERE request_id = p_request_id;
 IF FOUND THEN
   IF v_existing.layaway_id <> p_layaway_id OR
      v_existing.old_item_id <> p_old_item_id OR
      v_existing.new_variant_id <> p_new_variant_id OR
      v_existing.quantity <> p_quantity THEN
     RAISE EXCEPTION 'Esta operación ya se utilizó para un cambio diferente';
   END IF;
   RETURN jsonb_build_object(
     'success', true, 'duplicate', true, 'layaway_id', p_layaway_id,
     'total', v_existing.new_total, 'balance', v_existing.new_balance,
     'paid', v_existing.paid_unchanged
   );
 END IF;

 -- Se puede cambiar incluso después de liquidar, SIEMPRE antes de entregar.
 IF v_layaway.status NOT IN ('active','paid') THEN
   RAISE EXCEPTION 'Solo se permiten cambios antes de entregar o cancelar el apartado';
 END IF;
 IF v_layaway.total <> p_expected_total OR v_layaway.paid <> p_expected_paid OR
    abs(v_layaway.total - v_layaway.paid - v_layaway.balance) > 0.01 THEN
   RAISE EXCEPTION 'Los importes cambiaron. Actualiza el apartado antes de confirmar';
 END IF;
 IF abs(coalesce((SELECT sum(line_total) FROM public.layaway_items
    WHERE layaway_id=p_layaway_id),0) - v_layaway.subtotal) > 0.01 THEN
   RAISE EXCEPTION 'El detalle de prendas no concuerda con el subtotal del apartado';
 END IF;
 IF abs(coalesce((SELECT sum(amount) FROM public.layaway_payments
    WHERE layaway_id=p_layaway_id),0) - v_layaway.paid) > 0.01 THEN
   RAISE EXCEPTION 'El historial de abonos no concuerda con lo pagado. Revisa antes de cambiar';
 END IF;

 SELECT * INTO v_old_item FROM public.layaway_items
 WHERE id = p_old_item_id AND layaway_id = p_layaway_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'La prenda anterior ya no está en el apartado'; END IF;
 IF v_old_item.variant_id IS NULL THEN
   RAISE EXCEPTION 'La prenda anterior no tiene variante de inventario; revisa manualmente';
 END IF;
 IF v_old_item.variant_id = p_new_variant_id THEN
   RAISE EXCEPTION 'Selecciona una prenda o variante diferente';
 END IF;
 IF p_quantity > v_old_item.quantity OR
    p_expected_old_quantity <> v_old_item.quantity OR
    v_old_item.unit_price <> p_expected_old_price OR
    abs(v_old_item.line_total - v_old_item.unit_price*v_old_item.quantity)>0.01 THEN
   RAISE EXCEPTION 'La cantidad o precio de la prenda anterior cambió. Actualiza la pantalla';
 END IF;

 -- Bloquear ambas variantes en orden fijo evita interbloqueos en cambios cruzados.
 PERFORM 1 FROM public.product_variants
 WHERE id IN (v_old_item.variant_id, p_new_variant_id)
 ORDER BY id FOR UPDATE;
 SELECT * INTO v_old_variant FROM public.product_variants
 WHERE id = v_old_item.variant_id;
 SELECT * INTO v_new_variant FROM public.product_variants
 WHERE id = p_new_variant_id;
 IF v_old_variant.id IS NULL OR v_new_variant.id IS NULL THEN
   RAISE EXCEPTION 'Una de las prendas ya no existe en inventario';
 END IF;
 SELECT name INTO v_new_product_name FROM public.products
 WHERE id = v_new_variant.product_id AND is_active = true;
 IF v_new_product_name IS NULL OR NOT v_new_variant.is_active THEN
   RAISE EXCEPTION 'La prenda nueva está desactivada y no se puede reservar';
 END IF;
 IF v_new_variant.stock < p_quantity THEN
   RAISE EXCEPTION 'Existencias insuficientes para la prenda nueva (disponibles: %)', v_new_variant.stock;
 END IF;
 IF v_new_variant.price <> p_expected_new_price THEN
   RAISE EXCEPTION 'El precio de la prenda nueva cambió. Revisa de nuevo antes de confirmar';
 END IF;

 -- Precio del artículo original se conserva desde el apartado; precio del nuevo
 -- se consulta del inventario. NO tocar pagos, caja, depósitos ni anticipos.
 v_old_line_total := round(v_old_item.unit_price * p_quantity, 2);
 v_new_line_total := round(v_new_variant.price * p_quantity, 2);
 v_subtotal := round(v_layaway.subtotal - v_old_line_total + v_new_line_total, 2);
 v_total := round(v_subtotal - v_layaway.discount, 2);
 v_balance := round(v_total - v_layaway.paid, 2);
 IF v_subtotal < 0 OR v_total < 0 THEN
   RAISE EXCEPTION 'El nuevo total sería negativo. Revisa el descuento existente';
 END IF;
 IF v_balance < 0 THEN
   RAISE EXCEPTION 'El nuevo total sería menor a lo abonado. Requiere resolver devolución o saldo a favor antes de cambiar la prenda';
 END IF;

 UPDATE public.product_variants SET stock = stock + p_quantity
 WHERE id = v_old_variant.id RETURNING stock INTO v_old_stock_after;
 INSERT INTO public.inventory_movements(
  variant_id, movement_type, quantity, previous_stock, new_stock,
  reference_id, reason, user_id
 ) VALUES (
  v_old_variant.id, 'return', p_quantity, v_old_variant.stock, v_old_stock_after,
  p_layaway_id, 'Devolución por cambio de prenda · apartado ' || v_layaway.folio, auth.uid()
 );

 UPDATE public.product_variants SET stock = stock - p_quantity
 WHERE id = v_new_variant.id AND stock >= p_quantity
 RETURNING stock INTO v_new_stock_after;
 IF NOT FOUND THEN RAISE EXCEPTION 'Se agotó la prenda nueva; vuelve a revisar existencias'; END IF;
 INSERT INTO public.inventory_movements(
  variant_id, movement_type, quantity, previous_stock, new_stock,
  reference_id, reason, user_id
 ) VALUES (
  v_new_variant.id, 'adjustment', -p_quantity, v_new_variant.stock, v_new_stock_after,
  p_layaway_id, 'Reserva por cambio de prenda · apartado ' || v_layaway.folio, auth.uid()
 );

 IF p_quantity = v_old_item.quantity THEN
   -- Conserva la misma línea del apartado, reemplazando la foto financiera.
   UPDATE public.layaway_items SET
     variant_id = v_new_variant.id,
     product_name = v_new_product_name,
     variant_description = concat_ws(' / ',v_new_variant.size,v_new_variant.color),
     sku = v_new_variant.sku,
     unit_price = v_new_variant.price,
     line_total = v_new_line_total,
     created_at = now()
   WHERE id = v_old_item.id;
   v_new_item_id := v_old_item.id;
 ELSE
   -- Cambio parcial: la línea anterior conserva las prendas restantes.
   UPDATE public.layaway_items SET
     quantity = v_old_item.quantity - p_quantity,
     line_total = round(v_old_item.unit_price * (v_old_item.quantity - p_quantity), 2)
   WHERE id = v_old_item.id;
   INSERT INTO public.layaway_items(
     layaway_id, variant_id, product_name, variant_description, sku,
     quantity, unit_price, line_total
   ) VALUES (
     p_layaway_id, v_new_variant.id, v_new_product_name,
     concat_ws(' / ',v_new_variant.size,v_new_variant.color),
     v_new_variant.sku, p_quantity, v_new_variant.price, v_new_line_total
   ) RETURNING id INTO v_new_item_id;
 END IF;

 UPDATE public.layaways SET
   subtotal = v_subtotal, total = v_total, balance = v_balance,
   status = CASE WHEN v_balance = 0 THEN 'paid' ELSE 'active' END
 WHERE id = p_layaway_id;

 INSERT INTO public.layaway_item_exchanges(
   request_id, layaway_id, old_item_id, new_item_id,
   old_variant_id, new_variant_id, quantity,
   old_product_name, new_product_name, old_sku, new_sku,
   old_unit_price, old_item_created_at, new_unit_price, previous_subtotal, new_subtotal,
   previous_total, new_total, previous_balance, new_balance,
   paid_unchanged, reason, user_id
 ) VALUES (
   p_request_id, p_layaway_id, v_old_item.id, v_new_item_id,
   v_old_variant.id, v_new_variant.id, p_quantity,
   v_old_item.product_name, v_new_product_name, v_old_item.sku, v_new_variant.sku,
   v_old_item.unit_price, v_old_item.created_at, v_new_variant.price, v_layaway.subtotal, v_subtotal,
   v_layaway.total, v_total, v_layaway.balance, v_balance,
   v_layaway.paid, trim(p_reason), auth.uid()
 );

 RETURN jsonb_build_object(
  'success', true, 'layaway_id', p_layaway_id, 'folio', v_layaway.folio,
  'total', v_total, 'paid', v_layaway.paid, 'deposit', v_layaway.deposit,
  'balance', v_balance, 'status', CASE WHEN v_balance = 0 THEN 'paid' ELSE 'active' END
 );
END;
$$;

REVOKE ALL ON FUNCTION public.exchange_layaway_item(
 uuid, uuid, uuid, integer, integer, numeric, numeric, numeric, numeric, text, uuid
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.exchange_layaway_item(
 uuid, uuid, uuid, integer, integer, numeric, numeric, numeric, numeric, text, uuid
) TO authenticated;
