# Seguridad y privacidad

## Cómo está protegido

| Riesgo | Protección |
|---|---|
| Leer datos ajenos | Tablas en un esquema que la API no expone, sin permisos para la web y con RLS sin políticas. Cada función controla quién pregunta |
| Inventarse XP | El navegador manda deporte, esfuerzo, minutos y fecha. El cálculo es de Postgres |
| Cobrar dos veces | Clave única por carga, candado por persona y libro que solo agrega diferencias |
| Hacerse administrador | `es_admin` solo cambia por SQL, desde el panel de Supabase |
| Deducir el peso de alguien | Rankings con 70 kg para todos y sin calorías en perfiles ajenos |
| Robo de contraseñas | No hay contraseñas |
| Abusar del recordatorio | Exige una clave de 64 caracteres. En la base solo está su huella SHA-256 |
| Incrustar el sitio en otro | Cabeceras en `public/_headers`. **Solo rigen en Cloudflare**: GitHub Pages no permite configurarlas |
| Espiar los avisos al celular | Viajan vacíos. La base solo acepta direcciones de los servicios de Google, Apple, Mozilla y Microsoft |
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
| Clave del recordatorio y clave privada de los avisos | **Sí** | Propiedades del script |

Si uno se filtra: generar otro en su origen, reemplazarlo y anular el viejo. Para el recordatorio alcanza con ejecutar `preparar` de nuevo y pegar la línea nueva.

## Datos que se guardan

Mail, alias, actividad, metas, grupos y, si la persona quiere, el peso. **No** se piden edad, documento, ubicación ni antecedentes médicos. Cada uno puede exportar o eliminar todo desde Ajustes.

## Aspectos legales

Esto es orientación, no asesoramiento jurídico.

- Las bases incluyen exención de responsabilidad, asunción de riesgos y autorización presunta para menores. Se muestran al pie y no se aceptan con una casilla, por decisión del dueño.
- **Límite conocido:** en Argentina una exención total que nadie aceptó expresamente tiene alcance limitado, sobre todo frente a consumidores y menores.
- El peso y la actividad pueden considerarse datos vinculados con la salud (Ley 25.326).
- Antes de cobrar o vender a empresas: revisión de un abogado e inscripción de la base de datos si corresponde.

## Pendiente

- Copias de seguridad automáticas.
- Revisar los avisos de **Security Advisor** en Supabase después de crear el proyecto.
