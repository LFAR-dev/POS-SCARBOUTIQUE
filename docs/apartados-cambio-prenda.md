# Cambio de prenda en apartados — Scarlett Boutique

## Estado
Implementado en rama independiente **para revisión**, sin alterar la base de datos activa ni publicar en Vercel. El cambio solo funcionará después de aplicar la migración SQL correspondiente.

## Flujo para la administradora
1. Abrir **Apartados** y localizar el apartado activo o liquidado **no entregado**.
2. Pulsar **Cambiar prenda sin perder abonos**.
3. Seleccionar el renglón reservado que se va a sustituir (y cuántas piezas si eran varias).
4. Buscar la nueva prenda por nombre, talla, color o SKU.
5. Revisar la comparación del costo anterior y el nuevo, el descuento existente, anticipo, total abonado y saldo resultante.
6. Indicar motivo, marcar la confirmación y pulsar **Confirmar cambio**.
7. Revisar inventario: la prenda anterior vuelve a estar disponible si su producto/variante siguen activos; la nueva reduce existencias. El historial queda en el apartado.

## Reglas financieras
- **Nunca** se alteran `layaway_payments`, `deposit`, `paid`, formas de pago ni sesiones de caja.
- Se conserva el descuento original; solo cambia el subtotal, total y saldo pendientes, y el estado pasa a liquidado si el saldo llega a cero.
- Si la prenda nueva cuesta **más**, aumenta el saldo por cobrar; no se cobra automáticamente.
- Si cuesta **menos**, baja el saldo. Si el nuevo total sería inferior al monto ya abonado, el cambio se rechaza y se debe resolver antes una devolución o saldo a favor por procedimiento administrativo.
- Se rechazan cambios en apartados entregados o cancelados; los liquidados pero no entregados pueden cambiarse.
- La función SQL valida que el saldo concuerde con el total y pagos reales. Si hay inconsistencia, detiene el cambio.
- La función usa bloqueos en el apartado y en ambas variantes, y guarda un `request_id` único para evitar duplicación en reintentos.
- El historial `layaway_item_exchanges` conserva el antes/después, precios, cantidades, usuario, fecha y motivo.

## Orden para activar más adelante — NO ejecutar todavía
1. Revisar y aprobar este PR en GitHub.
2. Hacer respaldo/verificar consistencia de `layaways`, `layaway_items`, `layaway_payments`, `product_variants`, `inventory_movements`.
3. Aplicar **una sola vez** `supabase/migrations/20261125190000_apartados_cambio_prenda_seguro.sql` al proyecto **mnumczmqphwsdertmjgv**, antes de publicar interfaz nueva.
4. Probar en entorno separado con productos de prueba; verificar movimientos y auditoría.
5. Después de la aprobación, fusionar a `main` y permitir un único despliegue de Vercel.
6. Retirar la exclusión temporal de esta rama en `vercel.json` al preparar el despliegue definitivo, si ya no se requiere.

## Casos de prueba antes de publicación
- [ ] Una prenda por otra al mismo precio: `paid`, `deposit` y `balance` sin cambios; stock old +1, stock new -1.
- [ ] Prenda más cara: `paid` intacto y balance mayor exactamente por diferencia.
- [ ] Prenda más barata con saldo suficiente: `paid` intacto y balance menor.
- [ ] Nuevo precio menor a lo ya pagado: operación rechazada íntegramente.
- [ ] La prenda vieja estaba en stock 0: después del cambio vuelve a stock 1 y reaparece en catálogos activos.
- [ ] Variante destino con stock 0: no se permite confirmar.
- [ ] Cambiar 1 de 3 piezas: quedan 2 originales y 1 nueva.
- [ ] Producto con nuevo color/talla de la misma familia: acepta variante diferente.
- [ ] Apartado liquidado pero no entregado: admite intercambio y cambia de estado solo si el saldo lo requiere.
- [ ] Apartado entregado o cancelado: no permite cambio.
- [ ] Dos intentos con el mismo `request_id`: solo un movimiento de stock y una línea de auditoría.
- [ ] Un pago o inventario actualizado concurrentemente: rechazo por cambio de importe/precio/stock, sin movimientos a medias.
- [ ] iPhone Safari y Mac Safari: texto, selección, desplazamiento y confirmación visibles; prueba también Android/escritorio.
- [ ] Estado para compartir y perfil de cliente reflejan la nueva prenda, manteniendo los abonos anteriores.

## Consideración sobre productos archivados
Si un producto/variante fue desactivado deliberadamente en catálogo, la devolución repone su **stock**, pero **no deshace ese archivo administrativo**. Para volver a venderlo, una administradora debe reactivarlo explícitamente. Esto evita publicar sin querer mercancía descatalogada.
