-- Prueba INDEPENDIENTE: PostgreSQL efímero de GitHub Actions, NO Supabase real.
\set ON_ERROR_STOP on

CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $auth$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$auth$;

-- Esquema mínimo para validar función, RLS, restricciones y transacciones.
CREATE TABLE public.profiles (
 id uuid PRIMARY KEY, role text NOT NULL, is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.products (
 id uuid PRIMARY KEY, name text NOT NULL, is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.product_variants (
 id uuid PRIMARY KEY, product_id uuid NOT NULL REFERENCES public.products(id),
 sku text NOT NULL, size text, color text, price numeric(12,2) NOT NULL,
 stock integer NOT NULL CHECK (stock >= 0), is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.layaways (
 id uuid PRIMARY KEY, folio text NOT NULL, status text NOT NULL,
 subtotal numeric(12,2) NOT NULL, discount numeric(12,2) NOT NULL,
 total numeric(12,2) NOT NULL, paid numeric(12,2) NOT NULL,
 deposit numeric(12,2) NOT NULL, balance numeric(12,2) NOT NULL CHECK (balance >= 0)
);
CREATE TABLE public.layaway_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 layaway_id uuid NOT NULL REFERENCES public.layaways(id),
 variant_id uuid REFERENCES public.product_variants(id),
 product_name text NOT NULL, variant_description text, sku text NOT NULL,
 quantity integer NOT NULL CHECK (quantity > 0), unit_price numeric(12,2) NOT NULL,
 line_total numeric(12,2) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.layaway_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 layaway_id uuid NOT NULL REFERENCES public.layaways(id),
 amount numeric(12,2) NOT NULL CHECK(amount > 0)
);
CREATE TABLE public.inventory_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 variant_id uuid NOT NULL REFERENCES public.product_variants(id),
 movement_type text NOT NULL, quantity integer NOT NULL,
 previous_stock integer NOT NULL, new_stock integer NOT NULL,
 reference_id uuid, reason text, user_id uuid REFERENCES public.profiles(id)
);

\ir ../migrations/20261125190000_apartados_cambio_prenda_seguro.sql

INSERT INTO public.profiles VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','admin',true),
 ('99999999-9999-4999-8999-999999999999','cashier',true);
INSERT INTO public.products VALUES
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','Prenda anterior',true),
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','Prenda nueva',true),
 ('ffffffff-ffff-4fff-8fff-ffffffffffff','Prenda económica',true);
INSERT INTO public.product_variants VALUES
 ('11111111-1111-4111-8111-111111111111','dddddddd-dddd-4ddd-8ddd-dddddddddddd','SKU-ANT','M','Negro',100,0,true),
 ('22222222-2222-4222-8222-222222222222','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','SKU-NUE','L','Azul',130,2,true),
 ('33333333-3333-4333-8333-333333333333','ffffffff-ffff-4fff-8fff-ffffffffffff','SKU-BAR','M','Beige',5,2,true);
INSERT INTO public.layaways VALUES
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','AP-TEST-01','active',100,0,100,20,20,80),
 ('abababab-abab-4aba-8aba-abababababab','AP-TEST-02','active',200,0,200,40,40,160);
INSERT INTO public.layaway_items(id,layaway_id,variant_id,product_name,sku,quantity,unit_price,line_total)
VALUES
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '11111111-1111-4111-8111-111111111111','Prenda anterior','SKU-ANT',1,100,100),
 ('cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd','abababab-abab-4aba-8aba-abababababab',
  '11111111-1111-4111-8111-111111111111','Prenda anterior','SKU-ANT',2,100,200);
INSERT INTO public.layaway_payments(layaway_id,amount) VALUES
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',20),
 ('abababab-abab-4aba-8aba-abababababab',40);

SELECT set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',false);
SET ROLE authenticated;
-- 1. Sustitución completa de $100 por $130; anticipo y pago siguen $20.
SELECT public.exchange_layaway_item(
 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
 '22222222-2222-4222-8222-222222222222',
 1,1,100,130,100,20,'La clienta prefirió otra talla',
 '44444444-4444-4444-8444-444444444444'
) AS first_exchange;
-- 2. Reintento idéntico: debe retornar duplicate sin mover stock nuevamente.
SELECT public.exchange_layaway_item(
 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
 '22222222-2222-4222-8222-222222222222',
 1,1,100,130,100,20,'La clienta prefirió otra talla',
 '44444444-4444-4444-8444-444444444444'
) AS duplicate_exchange;
RESET ROLE;

DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.layaways WHERE folio='AP-TEST-01'
   AND subtotal=130 AND total=130 AND paid=20 AND deposit=20 AND balance=110 AND status='active')
 THEN RAISE EXCEPTION 'Falló el cálculo de importe/abonos del intercambio completo'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.product_variants
   WHERE sku='SKU-ANT' AND stock=1)
 OR NOT EXISTS(SELECT 1 FROM public.product_variants
   WHERE sku='SKU-NUE' AND stock=1)
 THEN RAISE EXCEPTION 'Falló devolución/reserva de inventario'; END IF;
 IF (SELECT count(*) FROM public.layaway_item_exchanges) <> 1
 OR (SELECT count(*) FROM public.inventory_movements) <> 2
 THEN RAISE EXCEPTION 'La idempotencia permitió un movimiento duplicado'; END IF;
 IF (SELECT sum(amount) FROM public.layaway_payments WHERE layaway_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') <> 20
 THEN RAISE EXCEPTION 'Se modificaron los pagos históricos'; END IF;
END $$;

-- 3. Bloquear saldo negativo (pagó $20, nueva prenda $5).
SET ROLE authenticated;
DO $$
BEGIN
 BEGIN
   PERFORM public.exchange_layaway_item(
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
   '33333333-3333-4333-8333-333333333333',
   1,1,130,5,130,20,'Cambio por una prenda más barata',
   '55555555-5555-4555-8555-555555555555');
   RAISE EXCEPTION 'La operación con sobrepago no fue bloqueada';
 EXCEPTION WHEN OTHERS THEN
   IF position('menor a lo abonado' in SQLERRM) = 0 THEN RAISE; END IF;
 END;
END $$;

-- 4. Cambiar solo una de dos prendas: queda 1 vieja y 1 nueva.
SELECT public.exchange_layaway_item(
 'abababab-abab-4aba-8aba-abababababab',
 'cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd',
 '22222222-2222-4222-8222-222222222222',
 1,2,100,130,200,40,'Cambio parcial de una pieza',
 '66666666-6666-4666-8666-666666666666'
) AS partial_exchange;
RESET ROLE;

DO $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.layaways
   WHERE folio='AP-TEST-02' AND subtotal=230 AND total=230
   AND paid=40 AND deposit=40 AND balance=190)
 OR NOT EXISTS(SELECT 1 FROM public.layaway_items
   WHERE id='cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd' AND quantity=1 AND line_total=100)
 OR NOT EXISTS(SELECT 1 FROM public.layaway_items
   WHERE layaway_id='abababab-abab-4aba-8aba-abababababab'
   AND sku='SKU-NUE' AND quantity=1 AND line_total=130)
 THEN RAISE EXCEPTION 'Falló el cambio parcial o el cálculo'; END IF;
 IF (SELECT count(*) FROM public.layaway_item_exchanges) <> 2
 OR (SELECT count(*) FROM public.inventory_movements) <> 4
 THEN RAISE EXCEPTION 'Falta auditoría/movimientos en cambio parcial'; END IF;
END $$;

-- 5. No se permite cambiar un apartado ya entregado.
UPDATE public.layaways SET status='delivered'
 WHERE id='abababab-abab-4aba-8aba-abababababab';
SET ROLE authenticated;
DO $$
BEGIN
 BEGIN
   PERFORM public.exchange_layaway_item(
    'abababab-abab-4aba-8aba-abababababab',
    'cdcdcdcd-cdcd-4cdc-8cdc-cdcdcdcdcdcd',
    '33333333-3333-4333-8333-333333333333',
    1,1,100,5,230,40,'No cambiar después de entrega',
    '77777777-7777-4777-8777-777777777777');
   RAISE EXCEPTION 'Permitió cambiar un apartado entregado';
 EXCEPTION WHEN OTHERS THEN
   IF position('antes de entregar' in SQLERRM) = 0 THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;

-- 6. Un usuario sin rol de admin no puede efectuar intercambios.
SELECT set_config('request.jwt.claim.sub','99999999-9999-4999-8999-999999999999',false);
SET ROLE authenticated;
DO $$
BEGIN
 BEGIN
   PERFORM public.exchange_layaway_item(
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    '33333333-3333-4333-8333-333333333333',
    1,1,130,5,130,20,'Operación no autorizada',
    '88888888-8888-4888-8888-888888888888');
   RAISE EXCEPTION 'Permitió operación a usuario sin permiso';
 EXCEPTION WHEN OTHERS THEN
   IF position('administradora activa' in SQLERRM) = 0 THEN RAISE; END IF;
 END;
END $$;
RESET ROLE;

-- 7. Después de las operaciones inválidas no se altera stock ni pagos.
DO $$
BEGIN
 IF (SELECT count(*) FROM public.inventory_movements) <> 4
 OR (SELECT count(*) FROM public.layaway_item_exchanges) <> 2
 OR (SELECT sum(amount) FROM public.layaway_payments) <> 60
 OR (SELECT sum(paid) FROM public.layaways) <> 60
 THEN RAISE EXCEPTION 'Un rechazo produjo efectos secundarios'; END IF;
END $$;
SELECT 'TODAS LAS PRUEBAS PASARON: pagos, stock, auditoría, idempotencia y permisos' AS resultado;
