# Puesta en marcha de MOVE

Paso a paso para que MOVE funcione en internet, con usuarios reales. No hace falta saber programar.
Calculá entre una y dos horas, tranquilo. Se hace una sola vez, en este orden.

**Todo es gratis** con los planes que se usan acá. Si alguna pantalla te pide tarjeta, pará y preguntá.

**Regla de oro:** tres cosas son secretas y no van nunca a GitHub, a un chat ni a un archivo: la contraseña de la base de datos, la contraseña de aplicación de Gmail y el *Client secret* de Google. Guardalas en tu administrador de contraseñas.

**Anotá a medida que avances** (estos tres datos son públicos, no hay problema):

| Dato | Dónde sale | Ejemplo |
|---|---|---|
| Dirección de Supabase | Parte B | `https://abcdefgh.supabase.co` |
| Clave pública | Parte B | `sb_publishable_...` |
| Dirección del sitio | Parte D | `https://move.algo.workers.dev` |

---

## A. La casilla de MOVE

1. Creá una cuenta de Gmail nueva para MOVE. Va a ser la que mande los mails y la dueña de Supabase.
2. En <https://myaccount.google.com/security> activá la **Verificación en 2 pasos**. Sin eso el paso siguiente no aparece.
3. Entrá a <https://myaccount.google.com/apppasswords>, poné de nombre `MOVE` y tocá **Crear**.
4. Google muestra 16 letras **una sola vez**. Guardalas: son la *contraseña de aplicación*.

> Si más adelante cambiás la contraseña de esa cuenta de Google, la de aplicación deja de servir y hay que crear otra.

## B. El proyecto de Supabase

Se crea con la casilla nueva, así no toca ninguno de tus proyectos actuales.

1. Cerrá sesión en Supabase (o usá una ventana de incógnito) y entrá a <https://supabase.com/dashboard> con la casilla de MOVE.
2. Creá la organización con el plan **Free** y después **New project**:
   - **Name:** `move`
   - **Database password:** la que genera el botón. Guardala.
   - **Region:** South America (São Paulo).
   - Si aparece la opción **Data API**, dejala activada.
3. Esperá un par de minutos a que termine.
4. Tocá **Connect**, arriba, y anotá la **Project URL**.
5. En **Settings > API Keys** anotá la **Publishable key** (empieza con `sb_publishable_`). La que dice **secret** no se usa: no la copies.

## C. La base de datos

En el menú de la izquierda, **SQL Editor**. Hay que correr cuatro archivos, **en orden y una sola vez cada uno**:

1. [0001_tablas.sql](../supabase/migrations/0001_tablas.sql)
2. [0002_catalogo.sql](../supabase/migrations/0002_catalogo.sql)
3. [0003_motor.sql](../supabase/migrations/0003_motor.sql)
4. [0004_api.sql](../supabase/migrations/0004_api.sql)

Con cada uno: abrilo en GitHub, tocá el ícono **Copy raw file**, pegalo en una consulta nueva y tocá **Run**. Tiene que decir *Success*. Si Supabase avisa que la consulta tiene operaciones destructivas o tablas sin RLS, confirmá: es esperable, porque el proyecto está vacío y la protección se activa al final del primer archivo.

**Comprobación.** Corré esto; tiene que devolver `50` y `7`:

```sql
select (select count(*) from app.deportes) deportes, (select count(*) from app.niveles) niveles;
```

> Si un archivo da error, no sigas con el siguiente. Copiá el mensaje y pasáselo a Claude.
> **No corras** nada de la carpeta `supabase/local`: es solo para el modo prueba.

## D. Publicar el sitio

**Antes:** completá `titular` y `contacto` en [src/marca.ts](../src/marca.ts), porque aparecen en las bases y en la política de privacidad. Desde GitHub: ícono del lápiz, escribir entre las comillas, **Commit changes**.

1. Entrá a <https://dash.cloudflare.com> (podés usar la cuenta que ya tenés).
2. **Workers & Pages > Create application > GitHub**. Autorizá el acceso si lo pide y elegí el repositorio `move`.
3. Completá:
   - **Nombre del proyecto:** `move`. Tiene que ser exactamente ese.
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy` (ya viene puesto)
   - En **Build variables and secrets** agregá dos variables:

     | Nombre | Valor |
     |---|---|
     | `VITE_SUPABASE_URL` | la dirección de Supabase |
     | `VITE_SUPABASE_CLAVE_PUBLICA` | la clave pública |

4. **Save and Deploy**. Cuando termina muestra la dirección que termina en `.workers.dev`. Anotala.

Desde ahora, cada cambio que llega a `main` en GitHub se publica solo.

> **¿Aparece "Probar ahora" al ingresar, sin pedir mail?** El sitio se armó sin las variables. Cargalas en **Settings > Build** y volvé a desplegar.

## E. Ingreso con código por mail

En Supabase:

1. **Authentication > URL Configuration**
   - **Site URL:** la dirección del sitio, sin barra final.
   - **Redirect URLs > Add URL:** la misma dirección seguida de `/inicio`. Agregá también `http://localhost:5180/inicio` para poder probar desde tu computadora.
2. **Authentication > Emails > SMTP Settings**, activá **Custom SMTP**:

   | Campo | Valor |
   |---|---|
   | Sender email | la casilla de MOVE |
   | Sender name | `MOVE` |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | la casilla de MOVE |
   | Password | las 16 letras de la parte A, sin espacios |

3. **Authentication > Emails > Templates**: en **Confirm sign up** y en **Magic link or OTP**, las dos, pegá el contenido de [codigo.html](../supabase/plantillas/codigo.html). Asunto de ambas:

   ```
   Tu código para entrar a MOVE: {{ .Token }}
   ```

4. **Authentication > Sign In / Providers > Email**: que esté activado, y que el largo del código (**Email OTP length**) sea `6`.
5. **Authentication > Rate Limits**: al activar el SMTP propio queda en 30 mails por hora. Subilo a `100`. Si vas a sumar un curso o una empresa entera a la vez, pediles que entren con Google.

**Comprobación.** Entrá al sitio, pedí un código con un mail tuyo y completá el alias.

## F. Ingreso con Google

1. En Supabase, **Authentication > Sign In / Providers > Google**: copiá la **Callback URL**. Dejá la pestaña abierta.
2. En <https://console.cloud.google.com>, con la casilla de MOVE, creá un proyecto llamado `MOVE`.
3. Buscá **Google Auth Platform** y tocá **Get started**:
   - Nombre: `MOVE`. Mail de asistencia: la casilla.
   - Público (**Audience**): **External**.
   - Mail de contacto: la casilla.
   - No subas un logo todavía: obliga a pasar por una verificación que puede demorar días.
4. **Clients > Create client**:
   - Tipo: **Web application**.
   - **Authorized JavaScript origins:** la dirección del sitio, sin nada después.
   - **Authorized redirect URIs:** la *Callback URL* que copiaste de Supabase.
   - Al crear, Google muestra **Client ID** y **Client secret**.
5. Volvé a la pestaña de Supabase, activá Google, pegá los dos datos y guardá.
6. En Google, **Audience > Publish app**, para que pueda entrar cualquiera.

**Comprobación.** Cerrá sesión en MOVE y entrá con Google.

> Es normal que Google diga "Ir a abcdefgh.supabase.co". Solo cambia con un dominio propio en Supabase, que es pago.

## G. Tu panel de administración

Primero entrá al sitio y creá tu alias. Después, en el **SQL Editor** de Supabase, con tu mail:

```sql
update app.perfiles set es_admin = true
where id = (select id from auth.users where email = 'TU-MAIL-ACA');
```

Volvé a cargar el sitio: en **Yo** aparece **Administración**. Nadie puede darse ese permiso desde la web.

## H. Recordatorio de las 18 h

1. Entrá a <https://script.google.com> con la casilla de MOVE y creá un proyecto llamado `MOVE recordatorio`.
2. Borrá lo que trae y pegá el contenido de [recordatorio.gs](../apps-script/recordatorio.gs).
3. Completá arriba de todo `SUPABASE_URL`, `CLAVE_PUBLICA` y `SITIO`. Guardá.
4. Elegí la función **preparar** y tocá **Ejecutar**. Google va a pedir permiso; como el script es tuyo, avisa que no está verificado: **Configuración avanzada > Ir a MOVE recordatorio**.
5. El registro muestra una línea que empieza con `insert into app.ajustes`. Copiala entera, pegala en el SQL Editor de Supabase y **Run**.
6. Elegí **probarConmigo** y **Ejecutar**: te llega un mail de ejemplo.

Listo: revisa cada hora y le escribe solo a quien no cargó nada, entre las 18 y las 21 de donde vive, una vez por día.

> **Límite:** una cuenta gratuita de Gmail manda hasta 100 de estos mails por día. Si hay más personas que cupo, van rotando: tienen prioridad las que hace más que no reciben uno.

## I. Prueba final

- [ ] Ingresar con código y con Google.
- [ ] Cargar una actividad y ver el festejo con el XP.
- [ ] Con dos cuentas, desde dos celulares: compartir el código, sumarse y confirmar el ×2.
- [ ] Fijar una meta, crear un grupo y entrar con el enlace desde otra cuenta.
- [ ] Ver el ranking y el panel de administración.
- [ ] En el celular, menú del navegador > **Agregar a pantalla de inicio**.
- [ ] Abrir las bases y la privacidad y confirmar que figuran el titular y el contacto.

## Mantenimiento

| Tema | Qué saber |
|---|---|
| **Copias de seguridad** | El plan gratuito de Supabase no las incluye. Antes de tener usuarios de verdad, pedile a Claude que arme una copia periódica. |
| **Pausa por falta de uso** | Supabase pausa los proyectos gratuitos con muy poca actividad durante 7 días y avisa antes por mail. La consulta horaria del recordatorio debería alcanzar para evitarlo. Si pasa: entrar y tocar **Resume project**. |
| **Cambios en la base** | Los cuatro archivos ya corridos no se editan más. Cada cambio nuevo es un archivo `0005_...sql` que se corre una vez. |
| **Dominio propio** | En Cloudflare, dentro del proyecto. Después hay que actualizar las partes E.1, F.4 y H.3. |

## Fuentes de esta guía

Consultadas en diciembre de 2026. Los nombres de los botones pueden cambiar:
[Google en Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google) ·
[SMTP](https://supabase.com/docs/guides/auth/auth-smtp) ·
[código por mail](https://supabase.com/docs/guides/auth/auth-email-passwordless) ·
[claves](https://supabase.com/docs/guides/api/api-keys) ·
[pausa](https://supabase.com/docs/guides/platform/free-project-pausing) ·
[publicación en Cloudflare](https://developers.cloudflare.com/workers/ci-cd/builds/) ·
[límites de Apps Script](https://developers.google.com/apps-script/guides/services/quotas) ·
[contraseñas de aplicación](https://support.google.com/accounts/answer/185833)
