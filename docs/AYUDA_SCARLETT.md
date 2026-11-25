# Ayuda Scarlett — guía de implementación

## Funciones incluidas
- Widget flotante animado, chat de ayuda y preguntas frecuentes en el POS.
- Voz: dictado y lectura mediante capacidades del navegador, si están disponibles.
- Incidencias, ideas y dudas guardadas en Supabase, con estados y notas para la administración.
- Panel de configuración: IA, voz, reportes, límites diarios/mensuales de preguntas y permisos sensibles.
- Ajustes de crédito y archivo lógico de productos: solo administradora, vista previa, motivo, confirmación literal y auditoría. El chat de IA nunca ejecuta escrituras.

## Activar inteligencia artificial
1. Crear una clave de proyecto en OpenAI Platform y configurar allí alertas y límite de gasto monetario.
2. Guardar OPENAI_API_KEY exclusivamente como variable secreta del servidor en el proyecto correcto de Vercel. Nunca usar NEXT_PUBLIC_ ni subirla al repositorio.
3. SCARLETT_AI_MODEL es opcional; la aplicación usa gpt-5-mini como opción inicial.
4. Realizar un despliegue controlado, entrar como administradora en Configuración → Ayuda Scarlett y activar el chat con IA.
5. Configurar cuotas diarias y mensuales de preguntas; no son un techo exacto de dinero.

## Designar a la administradora
- El POS actualmente tiene 2 perfiles cashier y 0 admin. La app NO asigna administradora automáticamente.
- Identificar con certeza qué usuario de Supabase Auth pertenece a la dueña. Verificar correo y UUID, sin contraseñas.
- Una persona autorizada en Supabase SQL Editor, con permisos de propietario, puede ejecutar una actualización dirigida del perfil verificado:
  UPDATE public.profiles SET role = 'admin' WHERE id = 'UUID_VERIFICADO';
- Volver a iniciar sesión. El disparador de seguridad bloquea autoasignaciones de rol admin desde el POS.
- Nunca asignar admin a todas las cuentas por comodidad.

## Consecuencias y controles
- Ajuste de saldo: cambia total y saldo, conserva pagos existentes; genera auditoría con valores antes y después; exige motivo y CONFIRMAR AJUSTE.
- Archivo de producto: desactiva el producto y sus variantes de nuevas ventas; conserva historial e inventario registrado; exige motivo y ARCHIVAR PRODUCTO.
- Ambos permisos desactivados inicialmente. Ninguna respuesta del chat puede ejecutarlos.
- No usar ajustes de crédito como sustituto de procedimientos fiscales/devoluciones.

## Reportes y alertas
- Los reportes de clientas y dependientas se guardan en assistant_reports y se consultan desde Configuración → Ayuda Scarlett.
- Una automatización de consulta avisa sobre nuevas incidencias sin modificar información.
- Los mensajes de chat NO se guardan en Supabase. Si está habilitada la IA, se envía el texto escrito a OpenAI con store:false.

## Revisión de aceptación
- Build de Vercel exitoso, pruebas en iPhone y Mac.
- Cajera: preguntas y reportes, pero sin acceso a cambios administrativos.
- Administradora designada: permisos y operaciones con confirmación, auditoría y bloqueos al cambiar un saldo simultáneamente.
- Sin clave de IA: guía local gratuita. Con clave: comprobar consulta y límites.
