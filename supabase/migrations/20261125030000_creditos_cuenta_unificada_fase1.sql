-- Fase 1: cuenta operativa unificada por clienta, sin borrar créditos existentes.
-- Las cuentas antiguas se conservan; nuevas compras van al crédito activo más antiguo.
-- Los pagos globales se distribuyen a los créditos activos de la misma clienta.
-- DDL aditivo compatible con la versión anterior del POS.

CREATE TABLE IF NOT EXISTS public.credit_account_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  credit_id uuid REFERENCES public.credits(id) ON DELETE SET NULL,
  operation_type text NOT NULL CHECK (operation_type IN ('charge', 'payment')),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  request_key text NOT NULL UNIQUE,
  notes text,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_credit_account_operations_customer_date
  ON public.credit_account_operations(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_credits_customer_active_date
  ON public.credits(customer_id, status, created_at, id);

ALTER TABLE public.credit_items
  ADD COLUMN IF NOT EXISTS account_operation_id uuid
  REFERENCES public.credit_account_operations(id) ON DELETE SET NULL;
ALTER TABLE public.credit_payments
  ADD COLUMN IF NOT EXISTS account_operation_id uuid
  REFERENCES public.credit_account_operations(id) ON DELETE SET NULL;

ALTER TABLE public.credit_account_operations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS credit_account_operations_select_auth ON public.credit_account_operations;
CREATE POLICY credit_account_operations_select_auth ON public.credit_account_operations
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);

REVOKE ALL ON public.credit_account_operations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.credit_account_operations TO authenticated;

CREATE OR REPLACE FUNCTION public.process_customer_credit(
  p_user_id uuid,
  p_cash_session_id uuid,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_items jsonb,
  p_deposit jsonb,
  p_discount numeric DEFAULT 0,
  p_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer record;
  v_credit record;
  v_variant record;
  v_item jsonb;
  v_qty integer;
  v_subtotal numeric(12,2) := 0;
  v_total numeric(12,2);
  v_deposit numeric(12,2) := 0;
  v_method text := 'cash';
  v_existing public.credit_account_operations%ROWTYPE;
  v_result jsonb;
  v_op_id uuid;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Sesión no autorizada';
  END IF;
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Selecciona una clienta registrada';
  END IF;
  IF p_idempotency_key IS NULL OR length(p_idempotency_key) NOT BETWEEN 8 AND 120 THEN
    RAISE EXCEPTION 'Falta identificador único de la operación';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Agrega al menos un producto';
  END IF;
  IF p_discount IS NULL OR p_discount < 0 OR p_discount > 99999999 THEN
    RAISE EXCEPTION 'Descuento inválido';
  END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(p_items)) <>
     (SELECT count(DISTINCT item->>'variant_id') FROM jsonb_array_elements(p_items) AS item) THEN
    RAISE EXCEPTION 'Un producto duplicado debe enviarse con su cantidad total';
  END IF;

  SELECT id, full_name, phone INTO v_customer
  FROM public.customers WHERE id = p_customer_id AND is_active IS TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clienta no encontrada';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('scarlett-credit-' || p_customer_id::text, 0));

  SELECT * INTO v_existing FROM public.credit_account_operations
   WHERE request_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.customer_id <> p_customer_id OR v_existing.operation_type <> 'charge' THEN
      RAISE EXCEPTION 'Identificador reutilizado para otra operación';
    END IF;
    SELECT * INTO v_credit FROM public.credits WHERE id=v_existing.credit_id;
    RETURN jsonb_build_object('success',true,'duplicate',true,
      'credit_id',v_credit.id,'folio',v_credit.folio,
      'balance',v_credit.balance,'total',v_credit.total);
  END IF;

  -- Se acepta el mismo folio antiguo como protección ante reintentos de primera compra.
  SELECT * INTO v_credit FROM public.credits WHERE folio = p_idempotency_key;
  IF FOUND THEN
    IF v_credit.customer_id <> p_customer_id THEN
      RAISE EXCEPTION 'Identificador de operación en uso';
    END IF;
    RETURN jsonb_build_object('success',true,'duplicate',true,
      'credit_id',v_credit.id,'folio',v_credit.folio,
      'balance',v_credit.balance,'total',v_credit.total);
  END IF;

  SELECT * INTO v_credit FROM public.credits
   WHERE customer_id=p_customer_id AND status='active'
   ORDER BY created_at, id LIMIT 1 FOR UPDATE;

  IF NOT FOUND THEN
    -- Conserva el flujo original para abrir la primera cuenta.
    v_result := public.process_credit(
      p_user_id, p_cash_session_id, p_customer_id, v_customer.full_name,
      v_customer.phone, p_items, p_deposit, p_discount, p_notes, p_idempotency_key
    );
    IF NOT COALESCE((v_result->>'success')::boolean, false) THEN
      RAISE EXCEPTION 'No se pudo abrir el crédito';
    END IF;
    INSERT INTO public.credit_account_operations
      (customer_id,credit_id,operation_type,amount,discount,request_key,notes,user_id)
    VALUES
      (p_customer_id,(v_result->>'credit_id')::uuid,'charge',
       (v_result->>'total')::numeric,p_discount,p_idempotency_key,p_notes,p_user_id);
    RETURN v_result || jsonb_build_object('reused_account',false);
  END IF;

  IF p_deposit IS NOT NULL AND p_deposit->>'amount' IS NOT NULL THEN
    v_deposit := (p_deposit->>'amount')::numeric;
    v_method := COALESCE(p_deposit->>'method','cash');
  END IF;
  IF v_deposit < 0 OR v_deposit <> round(v_deposit,2) THEN
    RAISE EXCEPTION 'Monto del abono inválido';
  END IF;
  IF v_method NOT IN ('cash','card','transfer','other') THEN
    RAISE EXCEPTION 'Método de pago inválido';
  END IF;

  -- Bloqueo determinista de variantes y cálculo desde precio de la base de datos.
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'variant_id'
  LOOP
    v_qty := (v_item->>'quantity')::integer;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida';
    END IF;
    SELECT v.*, p.name AS product_name INTO v_variant
    FROM public.product_variants v
    JOIN public.products p ON p.id=v.product_id
    WHERE v.id=(v_item->>'variant_id')::uuid AND v.is_active AND p.is_active
    FOR UPDATE OF v;
    IF NOT FOUND OR v_variant.stock < v_qty THEN
      RAISE EXCEPTION 'Producto no disponible o stock insuficiente';
    END IF;
    v_subtotal := v_subtotal + v_variant.price * v_qty;
  END LOOP;

  v_total := v_subtotal - p_discount;
  IF v_total < 0 THEN
    RAISE EXCEPTION 'El descuento excede el importe de los productos';
  END IF;
  IF v_deposit > v_total THEN
    RAISE EXCEPTION 'El anticipo de la nueva compra excede el importe de sus productos';
  END IF;

  INSERT INTO public.credit_account_operations
    (customer_id,credit_id,operation_type,amount,discount,request_key,notes,user_id)
  VALUES (p_customer_id,v_credit.id,'charge',v_total,p_discount,p_idempotency_key,p_notes,p_user_id)
  RETURNING id INTO v_op_id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'variant_id'
  LOOP
    v_qty := (v_item->>'quantity')::integer;
    SELECT v.*, p.name AS product_name INTO v_variant
    FROM public.product_variants v
    JOIN public.products p ON p.id=v.product_id
    WHERE v.id=(v_item->>'variant_id')::uuid;

    INSERT INTO public.credit_items
      (credit_id,variant_id,product_name,variant_description,sku,
       quantity,unit_price,line_total,account_operation_id)
    VALUES (v_credit.id,v_variant.id,v_variant.product_name,
       concat_ws(' / ',nullif(v_variant.size,''),nullif(v_variant.color,'')),
       v_variant.sku,v_qty,v_variant.price,v_variant.price*v_qty,v_op_id);

    UPDATE public.product_variants SET stock=stock-v_qty WHERE id=v_variant.id;
    INSERT INTO public.inventory_movements
      (variant_id,movement_type,quantity,previous_stock,new_stock,reference_id,reason,user_id)
    VALUES (v_variant.id,'adjustment',-v_qty,v_variant.stock,v_variant.stock-v_qty,
      v_credit.id,'Producto adicional al crédito '||v_credit.folio,p_user_id);
  END LOOP;

  IF v_deposit > 0 THEN
    INSERT INTO public.credit_payments
      (credit_id,amount,method,user_id,account_operation_id)
    VALUES (v_credit.id,v_deposit,v_method,p_user_id,v_op_id);
  END IF;

  UPDATE public.credits
    SET subtotal=subtotal+v_subtotal,
        discount=discount+p_discount,
        total=total+v_total,
        paid=paid+v_deposit,
        balance=balance+v_total-v_deposit,
        status=CASE WHEN balance+v_total-v_deposit=0 THEN 'paid' ELSE 'active' END,
        paid_at=CASE WHEN balance+v_total-v_deposit=0 THEN now() ELSE NULL END
    WHERE id=v_credit.id
    RETURNING * INTO v_credit;

  RETURN jsonb_build_object('success',true,'reused_account',true,
    'credit_id',v_credit.id,'folio',v_credit.folio,
    'balance',v_credit.balance,'total',v_credit.total,
    'charged',v_total,'payment',v_deposit,'operation_id',v_op_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.register_customer_credit_payment(
  p_customer_id uuid,
  p_amount numeric,
  p_method text,
  p_user_id uuid,
  p_reference text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_credit record;
  v_amount_left numeric(12,2);
  v_amount_applied numeric(12,2);
  v_total_balance numeric(12,2);
  v_op_id uuid;
  v_existing public.credit_account_operations%ROWTYPE;
  v_allocations jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR auth.uid()<>p_user_id THEN
    RAISE EXCEPTION 'Sesión no autorizada';
  END IF;
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Clienta requerida';
  END IF;
  IF p_idempotency_key IS NULL OR length(p_idempotency_key) NOT BETWEEN 8 AND 120 THEN
    RAISE EXCEPTION 'Falta identificador único del abono';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount <> round(p_amount,2) THEN
    RAISE EXCEPTION 'Monto de abono inválido';
  END IF;
  IF p_method NOT IN ('cash','card','transfer','other') THEN
    RAISE EXCEPTION 'Método de pago inválido';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('scarlett-credit-'||p_customer_id::text, 0));

  SELECT * INTO v_existing FROM public.credit_account_operations
  WHERE request_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.customer_id<>p_customer_id OR v_existing.operation_type<>'payment' THEN
      RAISE EXCEPTION 'Identificador reutilizado para otra operación';
    END IF;
    RETURN jsonb_build_object('success',true,'duplicate',true,
      'operation_id',v_existing.id,'paid',v_existing.amount);
  END IF;

  -- Bloquear todos los créditos activos para garantizar asignación y saldo correctos.
  PERFORM 1 FROM public.credits
   WHERE customer_id=p_customer_id AND status='active'
   ORDER BY created_at,id FOR UPDATE;
  SELECT COALESCE(sum(balance),0) INTO v_total_balance
  FROM public.credits WHERE customer_id=p_customer_id AND status='active';
  IF v_total_balance<=0 OR p_amount>v_total_balance THEN
    RAISE EXCEPTION 'El abono excede el saldo pendiente ($%)',v_total_balance;
  END IF;

  INSERT INTO public.credit_account_operations
    (customer_id,operation_type,amount,request_key,notes,user_id)
  VALUES (p_customer_id,'payment',p_amount,p_idempotency_key,p_reference,p_user_id)
  RETURNING id INTO v_op_id;
  v_amount_left:=p_amount;

  FOR v_credit IN SELECT * FROM public.credits
   WHERE customer_id=p_customer_id AND status='active'
   ORDER BY created_at,id
  LOOP
    EXIT WHEN v_amount_left<=0;
    v_amount_applied:=LEAST(v_amount_left,v_credit.balance);
    IF v_amount_applied<=0 THEN CONTINUE; END IF;

    INSERT INTO public.credit_payments
      (credit_id,amount,method,reference,user_id,account_operation_id)
    VALUES (v_credit.id,v_amount_applied,p_method,p_reference,p_user_id,v_op_id);

    UPDATE public.credits SET
      paid=paid+v_amount_applied,
      balance=balance-v_amount_applied,
      status=CASE WHEN balance-v_amount_applied=0 THEN 'paid' ELSE 'active' END,
      paid_at=CASE WHEN balance-v_amount_applied=0 THEN now() ELSE paid_at END
    WHERE id=v_credit.id;

    v_allocations:=v_allocations||jsonb_build_array(jsonb_build_object(
      'credit_id',v_credit.id,'amount',v_amount_applied
    ));
    v_amount_left:=v_amount_left-v_amount_applied;
  END LOOP;

  RETURN jsonb_build_object('success',true,'operation_id',v_op_id,
    'paid',p_amount,'balance',v_total_balance-p_amount,'allocations',v_allocations);
END;
$$;

REVOKE ALL ON FUNCTION public.process_customer_credit(uuid,uuid,uuid,text,text,jsonb,jsonb,numeric,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.register_customer_credit_payment(uuid,numeric,text,uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.process_customer_credit(uuid,uuid,uuid,text,text,jsonb,jsonb,numeric,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_customer_credit_payment(uuid,numeric,text,uuid,text,text) TO authenticated;
