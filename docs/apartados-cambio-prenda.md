# Cambio de prenda en Apartados — plan de revisión

## Alcance
En Apartados se habilita **Cambiar prenda** para apartados `active` y `paid`
siempre que no se hayan entregado. Puede intercambiar una o varias unidades
de una línea por otra variante disponible (talla/color/producto diferente).

La operación se confirma desde un modal adaptado a móviles, con vista previa
de los productos, precio anterior/nuevo, total, anticipo intacto, abonos
intactos, diferencia y nuevo saldo.

## Reglas contables y de inventario
- El folio, clienta, fecha, anticipo (`deposit`), total abonado (`paid`) y
  todos los registros de `layaway_payments` permanecen intactos.
- La prenda devuelta incrementa el `stock` de su variante; la nueva lo reduce.
  Ambos cambios y sus movimientos de inventario son una sola transacción SQL.
- Un producto que estaba agotado reaparece automáticamente si estaba activo y
  se le devuelve stock. No se reactiva ningún producto archivado intencionalmente.
- Se utiliza el **precio actual de la nueva variante** y el **precio registrado
  de la prenda antigua**, conservando el descuento existente.
- Un cambio más caro aumenta el saldo; uno más económico lo reduce.
- Si el nuevo total fuera **inferior a lo ya pagado**, el cambio se bloquea:
  no existe aquí una devolución/nota de crédito automática.
- El apartado `paid` vuelve a `active` si el cambio crea saldo pendiente.
- Nunca se modifican apartados `cancelled` o `delivered`.
- Cada sustitución se registra en `layaway_item_exchanges` con actor, fecha,
  variantes, cantidades, importes anteriores y nuevos, y motivo.

## Secuencia segura de publicación (pendiente de aprobación)
1. Revisar el PR y aprobar el diseño.
2. Aplicar `supabase/migrations/20261125190000_apartados_cambio_prenda.sql`
   en el proyecto **Pos Scarlett (mnumczmqphwsdertmjgv)** mediante una
   migración controlada, y comprobar los permisos y la función.
3. Validar en una cuenta de prueba: mismas prendas, cambio con diferencia
   de precio, pago previo, stock agotado y operación duplicada.
4. Sólo entonces fusionar el PR a `main` y desplegar una vez en Vercel.
5. Verificar que productos, ventas, reportes y apartados continúan correctos.

**Esta rama no modifica datos de producción ni publica el módulo.**

## Casos de aceptación
| Caso | Resultado esperado |
| --- | --- |
| Cambiar prenda de $300 por otra de $300 | Mismo saldo y pagos; stock antiguo +1, nuevo -1 |
| Cambiar $300 por $450 | El saldo aumenta $150; no se crea abono |
| Cambiar $300 por $220 con sólo $100 pagados | Saldo disminuye $80; pagos intactos |
| Cambiar a un artículo de $100 con $200 abonados | Bloquear sin modificar registros |
| Prenda vieja agotada (stock 0) | Devuelta al stock, aparece nuevamente en catálogo si está activa |
| Nueva prenda agotada | Bloquear, no devolver stock viejo |
| Apartado liquidado y sin entregar | Permitir, puede quedar activo con nuevo saldo |
| Apartado cancelado o entregado | Bloquear |
| Dos solicitudes iguales por doble clic | Procesar una sola vez gracias a la clave de idempotencia |
| Pago o precio cambia mientras se confirma | Rechazar y pedir actualizar |
| Línea con cantidad 2, cambia 1 | Permanece una prenda antigua y se reserva una nueva |
| Error a mitad de transacción | PostgreSQL revierte stock, ítems, saldo y auditoría juntos |

## Pendientes de validación
La migración aún **no está aplicada** y por eso no se han efectuado
intercambios reales; las comprobaciones locales/de CI no prueban el RPC
contra datos de producción. Confirmar en la vista previa después de la
migración y antes del despliegue final.
