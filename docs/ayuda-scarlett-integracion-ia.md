# Ayuda Scarlett — IA real y operaciones seguras

## Estado y requisitos
La aplicación ya tiene integración de consultas de texto con **OpenAI Responses API** en
`src/app/api/ayuda-scarlett/route.ts`, con historial privado y límites de consultas en
Supabase. **ChatGPT Plus/Go/Pro y la API no comparten una clave ni facturación.**
La aplicación no puede obtener una clave directamente de ChatGPT.

Para activar el modelo (solo la persona responsable del proyecto):
1. Abrir https://platform.openai.com/api-keys con tu propia sesión de la API.
2. Crear una clave privada de un proyecto y configurar un límite/presupuesto de
   gasto en ese proyecto. La API puede tener costos distintos a ChatGPT.
3. En el proyecto Vercel correcto, abrir Settings → Environment Variables.
   Crear `OPENAI_API_KEY` como **variable privada**, en los entornos de uso
   (producción y, si corresponde, vista previa). **NO** usar `NEXT_PUBLIC_`.
   No colocar claves en GitHub, capturas ni en el chat.
4. Desplegar la versión de `main` con esa variable de servidor.
5. La cuenta designada como soporte técnico puede abrir directamente
   `/configuracion/ayuda` y activar `Chat con inteligencia artificial` en
   los ajustes protegidos. El enlace no aparece en el POS de la clienta.
6. Validar primero una duda no cubierta por la guía y confirmar que el encabezado
   indique «Asistente inteligente disponible».

Los topes configurados inicialmente son **10 consultas IA/día** y **100/mes**
compartidas por ambas cuentas y un máximo de **250 tokens de salida**.
La guía integrada, preguntas repetidas guardadas y la lectura de voz local
no usan la API. Los topes de preguntas no son un límite exacto de dinero;
configurar también los controles de presupuesto del proveedor.

## Operación segura: cambiar una prenda
Cuando escriben «quiero cambiar una prenda de un apartado», la aplicación
reconoce la intención sin gastar tokens y ofrece **Elegir apartado y revisar
cambio**.

Al pulsar, solicita al backend (con la sesión de Supabase, sin servicio de
modelo) los apartados activos o liquidados sin entregar y las variantes con
existencias. La clienta selecciona el apartado, prenda antigua, prenda nueva
y cantidad. El formulario muestra el cambio previsto en stock y saldo; nada
se escribe antes de la confirmación explícita.

Al confirmar usa la acción server `exchangeLayawayItem` ya existente y su
RPC transaccional en Supabase; este RPC valida rol, estado, precio, existencias,
pagos, idempotencia y registra la auditoría. El anticipo y los abonos no se
modifican. Si el nuevo total quedara por debajo de lo pagado, se rechaza para
evitar saldos negativos.

**La IA no ejecuta SQL, no recibe una clave service_role ni envía datos
personales de las clientas al modelo.** No hay operaciones sobre productos o
créditos fuera de los flujos validados del POS.

## Comprobaciones antes de publicar
- [ ] TypeScript, ESLint y PostgreSQL CI pasan.
- [ ] Chat: «cambia una prenda del apartado» muestra acción operativa.
- [ ] Apartado: se puede seleccionar y comparar productos/importe sin escribir.
- [ ] Cancelar no cambia datos.
- [ ] Confirmar aplica una sola transacción, conserva abonos, devuelve stock
      antiguo, descuenta nuevo y registra historial.
- [ ] iPhone Safari, Mac y Android: selector y modal no quedan tapados por robot.
- [ ] Pregunta compleja con API activada responde con el modelo; sin clave
      responde mediante guía local, **sin fingir ser IA generativa**.
