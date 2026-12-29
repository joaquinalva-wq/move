# Seguridad y privacidad

## Cómo está protegido

| Riesgo | Protección |
|---|---|
| Leer datos ajenos | Tablas en un esquema que la API no expone, sin permisos para la web y con RLS sin políticas. Cada función controla quién pregunta |
| Inventarse calorías | El navegador manda deporte, distancia u opción, minutos y fecha. El cálculo es de Postgres, que rechaza velocidades y vatios imposibles |
| Cobrar dos veces | Clave única por carga, candado por persona y libro que solo agrega diferencias |
| Hacerse administrador | `es_admin` solo cambia por SQL, desde el panel de Supabase |
| Deducir el peso de alguien | Rankings con 70 kg para todos y sin calorías en perfiles ajenos |
| Robo de contraseñas | No hay contraseñas |
| Abusar del recordatorio o bajarse la copia de respaldo | Exigen la clave del script, de 64 caracteres. En la base solo está su huella SHA-256 |
| Incrustar el sitio en otro | Cabeceras en `public/_headers`. **Solo rigen en Cloudflare**: GitHub Pages no permite configurarlas |
| Espiar los avisos al celular | La señal viaja vacía. El celular le pregunta a MOVE qué mostrar con la dirección que le dio su navegador, que es al azar y no se puede adivinar; se le contesta una sola vez. El aviso dice quién escribió, nunca qué. La base solo acepta direcciones de los servicios de Google, Apple, Mozilla y Microsoft |
| Mensajes de desconocidos | Texto libre, solo entre quienes comparten un grupo o un plan. A cualquier otra persona visible se le puede mandar una frase ya escrita, una por día; no acepta otro texto. 280 letras, 10 seguidos sin respuesta y 200 por día. Se bloquea a una persona o se apagan en Ajustes. Quien eligió no aparecer no recibe nada, ni probando identificadores |
| Que alguien de afuera lea o comente lo de un grupo | El servidor controla en cada pedido que las dos personas estén en ese grupo. Al salir, se deja de ver. Un comentario lo borran quien lo escribió, quien hizo la actividad y quien creó el grupo |
| Saber dónde está alguien | La zona de un plan la escribe la persona. MOVE no pide la ubicación. El plan lo ven sus grupos, salvo que elija mostrarlo a todos, y quien tenga el enlace, que no se puede adivinar |
| Que una empresa o un colegio vigile a su gente | El panel lo abre solo quien creó el grupo y trae totales, nunca nombres. Promedios, porcentajes y actividades viajan vacíos si salen de menos de 5 personas |
| Deducir a alguien en los totales de la comunidad | Solo cuentan quienes aparecen en el ranking general, que ya muestra sus calorías, días y minutos. Son totales, sin nombres |
| Aparecer sin querer en Gente | Se ven alias y atleta, y solo con cuenta. El dibujo mejora con el nivel, así que lo deja intuir, y la política lo dice; escrito aparece solo si está en el ranking; los deportes, si comparte sus estadísticas. Se apaga en Ajustes. No aparece quien está bloqueado ni suspendido |
| Exponer a alguien en la pantalla grande | Solo aparece quien aceptó el ranking general. Los demás suman al total sin nombre |
| Algo ofensivo, falso o de spam en el muro | Solo se escribe y se lee con cuenta. 10 publicaciones y 60 comentarios por día, enlaces solo `https://` y sin fotos. Cualquiera avisa; con tres avisos de personas distintas se oculta solo hasta que lo mire quien administra, en **Administración > Muro**. Cada decisión queda en la auditoría. Entre bloqueados no se ven |
| Quedarse con un grupo ajeno | Quien está a cargo no puede borrarlo, sacar a quien lo creó ni nombrar a otros a cargo: lo controla el servidor |
| Espiar un grupo privado con un desafío | No aparece como rival para gente de afuera. Se lo desafía solo con el enlace, y del rival se ve el total por persona, nunca quién hizo cuánto |
| Llenarse de premios con cuentas propias | Recomendar da estrellas y ropa, nunca calorías ni puestos. Cada cuenta cuenta una vez y hace falta un mail real |
| Datos del reloj | El archivo se lee en el dispositivo y no se sube. De Garmin viajan identificador, tipo, fecha, duración, velocidad, vatios e intensidad (suave, media o fuerte); nunca recorrido ni pulsaciones |
| Cargar actividades a nombre de otro | `reloj` exige el código personal de 64 caracteres y solo carga en la cuenta que lo creó. En la base está su huella SHA-256. Se anula al desconectar o al pedir uno nuevo. En el camino del celular va en la dirección que se abre en Google: quien lo consiguiera solo podría sumar actividades a esa cuenta, no leer nada |
| Repositorio público | No contiene claves ni datos de personas. La seguridad está en la base, no en esconder el código |

`tests/privacidad.test.ts` comprueba permisos, privacidad y administración con los roles reales.

## Secretos

| Dato | ¿Secreto? | Dónde vive |
|---|---|---|
| Dirección y clave pública de Supabase | No | Variables de GitHub Actions, Apps Script |
| Contraseña de la base | **Sí** | Administrador de contraseñas |
| Clave `secret` / `service_role` | **Sí** | No se usa. No copiarla |
| Contraseña de aplicación de Gmail | **Sí** | Supabase, SMTP |
| Client secret de Google | **Sí** | Supabase, proveedor Google |
| Clave personal de Garmin | **Sí** | En la cuenta de Google de cada persona, en las propiedades de usuario del conector o en su copia propia. MOVE no la recibe. En la página compartida, el dueño del conector no ve lo guardado por otras personas, pero sí decide qué hace el programa: por eso solo lo edita la casilla de MOVE, con verificación en dos pasos. Vence sola |
| Código personal del conector | **Sí** | En el mismo programa. Solo permite sumar actividades a esa cuenta |
| Clave del script y clave privada de los avisos | **Sí** | Propiedades del script. La primera también permite bajar la copia de respaldo, con los mails de todos |
| Copias de respaldo | **Sí** | Carpeta privada en el Drive de MOVE. No compartirla ni subirla a GitHub |

**La casilla de MOVE es la llave de todo:** quien entre ahí ve las copias y administra la base. Tiene que tener verificación en dos pasos.

Si uno se filtra: generar otro en su origen, reemplazarlo y anular el viejo. Para la clave del script alcanza con ejecutar `preparar` de nuevo y pegar la línea nueva.

## Datos que se guardan

Mail, alias, actividad, metas, grupos, planes, mensajes, pasos, hábitos (los ve solo su dueño y, si uno se hace de a dos, la otra persona ve ese), lo que publica en el muro, lo que comenta en sus grupos, con el enlace de quién entró y, si la persona quiere, el peso. **No** se piden edad, documento, ubicación ni antecedentes médicos. Cada uno puede exportar o eliminar todo desde Ajustes. Los mensajes no están cifrados de punta a punta: con acceso a la base se podrían leer, y la política de privacidad lo dice. El panel de administración no los muestra.

## Aspectos legales

Esto es orientación, no asesoramiento jurídico.

- Las bases incluyen exención de responsabilidad, asunción de riesgos y autorización presunta para menores. Se muestran al pie y no se aceptan con una casilla, por decisión del dueño.
- **Límite conocido:** en Argentina una exención total que nadie aceptó expresamente tiene alcance limitado, sobre todo frente a consumidores y menores.
- El peso y la actividad pueden considerarse datos vinculados con la salud (Ley 25.326).
- Antes de cobrar o vender a empresas: revisión de un abogado e inscripción de la base de datos si corresponde.

## Pendiente

- Probar una recuperación completa en un proyecto real de Supabase. La ida y vuelta está probada en Postgres en memoria.
- Revisar los avisos de **Security Advisor** en Supabase después de crear el proyecto.
