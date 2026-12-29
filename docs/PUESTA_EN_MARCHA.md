# Puesta en marcha de MOVE

Paso a paso para que MOVE funcione en internet, con usuarios reales. No hace falta saber programar.
Calculá entre una y dos horas, tranquilo. Se hace una sola vez, en este orden.

**¿Hace falta Supabase para la prueba con amigos?** Sí. GitHub Pages solo muestra la página: no guarda nada. Las cuentas, los grupos, el ranking y las invitaciones viven en Supabase. Sin él, cada persona vería solo lo suyo.

**Todo es gratis** con los planes que se usan acá. Si alguna pantalla te pide tarjeta, pará y preguntá.

**Regla de oro:** tres cosas son secretas y no van nunca a GitHub, a un chat ni a un archivo: la contraseña de la base de datos, la contraseña de aplicación de Gmail y el *Client secret* de Google. Guardalas en tu administrador de contraseñas.

**Anotá a medida que avances** (estos tres datos son públicos, no hay problema):

| Dato | Dónde sale | Ejemplo |
|---|---|---|
| Dirección de Supabase | Parte B | `https://abcdefgh.supabase.co` |
| Clave pública | Parte B | `sb_publishable_...` |
| Dirección del sitio | Parte D | `https://joaquinalva-wq.github.io/move` |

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

1. Abrí [instalar.sql](../supabase/instalar.sql) en GitHub y tocá el ícono **Copy raw file** (dos hojitas, arriba a la derecha del texto).
2. En Supabase, menú de la izquierda, **SQL Editor**. Pegalo entero en una consulta nueva y tocá **Run**.
3. Si avisa que hay operaciones destructivas o tablas sin RLS, confirmá: es esperable, el proyecto está vacío y la protección se activa en ese mismo archivo.
4. **Comprobación:** abajo tiene que aparecer una fila con `deportes` **64** y `niveles` **7**.

> Es todo o nada: si da error, no queda nada a medio hacer. Copiá el mensaje y pasáselo a Claude.
> Se corre **una sola vez**. No corras nada de la carpeta `supabase/local`: es solo para el modo prueba.

### Si la base ya estaba instalada: actualizarla

`instalar.sql` es para una base vacía y ya trae todo. Una base que ya está andando se actualiza con archivos aparte, **en orden y una sola vez cada uno**:

| Archivo | Qué trae | Cómo se nota |
|---|---|---|
| [actualizar-0005.sql](../supabase/actualizar-0005.sql) | Planes, mensajes, desafío de la semana, ligas, ropa del atleta y reloj | En el menú, **Grupos** pasa a llamarse **Juntos** |
| [actualizar-0006.sql](../supabase/actualizar-0006.sql) | Calorías en lugar de XP, e intensidad por distancia, vatios o qué hiciste | El número grande del inicio dice **kcal** |
| [actualizar-0007.sql](../supabase/actualizar-0007.sql) | Garmin automático para quien lo conecte | En el Inicio, **Vincular reloj**: el botón muestra el paso a paso |
| [actualizar-0008.sql](../supabase/actualizar-0008.sql) | Avisos de mensajes y de planes, y copia de respaldo. Después hay que [volver a pegar el script](#si-el-script-ya-estaba-andando-actualizarlo) | En **Yo > Ajustes** aparece **Avisos en el celular**, con cuatro llaves |
| [actualizar-0009.sql](../supabase/actualizar-0009.sql) | Tu plan de 4 semanas, récords, tu mes, planes que se cargan juntos, tercera contextura, y panel y pantalla grande para empresas y colegios | En **Yo** aparece **Tu plan de 4 semanas** |
| [actualizar-0010.sql](../supabase/actualizar-0010.sql) | Modos de grupo (competencia, equipo y equipos que compiten) y la comunidad | En **Ranking** aparece **Comunidad** |
| [actualizar-0011.sql](../supabase/actualizar-0011.sql) | Desbloqueos y etapas del atleta, el aviso del día a la hora que quieras, y la gente de MOVE | En **Juntos** aparece **Gente** |
| [actualizar-0012.sql](../supabase/actualizar-0012.sql) | Pasos, recomendar MOVE y el muro de alimentación | En el Inicio aparece **Comer bien** |
| [actualizar-0013.sql](../supabase/actualizar-0013.sql) | El muro de cada grupo, alentar a cualquiera, 14 deportes más y las calorías por mes y por año | Al abrir un grupo, lo primero es **Muro** |
| [actualizar-0014.sql](../supabase/actualizar-0014.sql) | La meta del mes y la del año arrancan el día en que cada uno se la pone | En **Metas**, al tocar **Año**, dice "Arranca hoy y termina el…" |
| [actualizar-0015.sql](../supabase/actualizar-0015.sql) | Hábitos y pomodoros con recordatorio, cuatro fondos nuevos y el arreglo del panel de empresas los domingos a la noche. El script de Google no cambia | En el Inicio aparece **Hábitos** |
| [actualizar-0016.sql](../supabase/actualizar-0016.sql) | Bienvenida a quien se suma, varias personas a cargo de un grupo, planes que se repiten, desafío entre dos grupos, hábitos de a dos y ropa nueva para el atleta. El script de Google no cambia | En **Yo > Cambiar mi atleta > Ropa** se pueden tocar las prendas |

1. Abrí el archivo en GitHub y tocá **Copy raw file**.
2. En Supabase, **SQL Editor**, consulta nueva: pegalo entero y tocá **Run**. Si avisa que hay operaciones destructivas, confirmá: cambia funciones, no borra ninguna actividad.
3. **Comprobación:** abajo aparece `Listo: MOVE quedó actualizada.` Repetí con el que sigue y volvé a abrir MOVE.

Si se pega dos veces o fuera de orden, avisa y no cambia nada. Con la 0006, los totales y niveles se recalculan en calorías a partir de lo ya cargado: los números cambian. Mientras no se corran, la app sigue funcionando como antes, sin esas partes.

## D. Publicar el sitio (GitHub Pages)

Todo en <https://github.com/joaquinalva-wq/move>, con tu cuenta de GitHub de siempre.

1. **El contacto.** Ya está: `move.pro.arg@gmail.com`, en las bases y en la privacidad. Para cambiarlo, `contacto` en [src/marca.ts](../src/marca.ts).
2. **La conexión con Supabase.** **Settings > Secrets and variables > Actions**, pestaña **Variables** (no *Secrets*), **New repository variable**, dos veces:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | la dirección de Supabase |
   | `VITE_SUPABASE_CLAVE_PUBLICA` | la clave pública |

3. **Hacerlo público.** **Settings > General**, al final, **Danger Zone > Change visibility > Public**, y confirmar. El plan gratuito solo publica repositorios públicos. Se va a poder ver el código, no los datos de las personas: esos viven en Supabase.
4. **Activar la publicación.** **Settings > Pages > Build and deployment > Source: GitHub Actions**. No elijas ninguna plantilla.
5. **Publicar.** Pestaña **Actions > Publicar > Run workflow > Run workflow**. Tarda unos tres minutos. Cuando queda en verde, el sitio está en:

   ```
   https://joaquinalva-wq.github.io/move
   ```

Desde ahora, cada cambio que llega a `main` corre las pruebas y, si pasan, se publica solo.

> **¿Aparece "Probar ahora" al ingresar, sin pedir mail?** Faltan las variables del punto 2, o se cargaron después de publicar. Revisalas y repetí el punto 5.

## E. Ingreso con código por mail

En Supabase:

1. **Authentication > URL Configuration**
   - **Site URL:** la dirección del sitio, sin barra final.
   - **Redirect URLs > Add URL**, dos: `https://joaquinalva-wq.github.io/move/**` y `http://localhost:5180/**` (para probar desde tu computadora). Los asteriscos van.
2. **Authentication > Emails > SMTP Settings**, activá **Custom SMTP**:

   | Campo | Valor |
   |---|---|
   | Sender email | la casilla de MOVE |
   | Sender name | `MOVE` |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | la casilla de MOVE |
   | Password | las 16 letras de la parte A, sin espacios |

3. **Authentication > Emails > Templates.** Son dos plantillas, **Confirm sign up** (primer ingreso) y **Magic link or OTP** (los siguientes). En cada una, lo mismo:
   - **Subject:** borrá lo que hay y pegá:

     ```
     Tu código para entrar a MOVE: {{ .Token }}
     ```

   - **Body**, pestaña **Source:** clic adentro, Ctrl+A, borrar, y pegar todo el contenido de [codigo.html](../supabase/plantillas/codigo.html).
   - En **Preview** se ve el diseño. **Save changes**.

   `{{ .Token }}` va tal cual: Supabase lo reemplaza por el código de cada persona. Si queda el texto original, llega un enlace en vez del código y nadie puede entrar.

4. **Authentication > Sign In / Providers > Email**: que esté activado, y que el largo del código (**Email OTP length**) sea `6`.
5. **Authentication > Rate Limits**: al activar el SMTP propio queda en 30 mails por hora. Subilo a `100`. Si vas a sumar un curso o una empresa entera a la vez, pediles que entren con Google.

**Comprobación.** Entrá al sitio, pedí un código con un mail tuyo y completá el alias. Después repetilo con un mail **que nunca haya entrado y que no sea el de tu cuenta de Supabase**: es la única prueba que vale para los demás.

### Si a alguien no le llega el código

**Lo más común es que esté en Spam**: así pasó el 27 de diciembre de 2026, con el SMTP bien configurado. La casilla de MOVE es nueva y Gmail todavía no la conoce. Marcar **No es spam** lo arregla para esa persona, y la pantalla del código ya lo avisa. La solución de fondo es mandar desde un dominio propio ([parte L](#l-después-del-piloto-repositorio-privado)).

Si tampoco está ahí, mirá quién figura como remitente en un mail que sí haya llegado:

- **Termina en `supabase.io` o `supabase.co`:** el SMTP propio está apagado. Así, Supabase solo le manda mails a quienes son parte de tu proyecto, o sea a vos. Volvé al punto 2, activalo y guardá.
- **Es la casilla de MOVE:** el SMTP está prendido. Seguí con esta lista, en orden:
  1. **Authentication > Logs** (o **Logs > Auth**): pedí un código y mirá qué dice en ese minuto.
     - `Email address not authorized`: el SMTP propio no quedó guardado. Punto 2.
     - `535` o `Username and Password not accepted`: la contraseña de aplicación ya no sirve. Pasa si se cambió la clave de la casilla. Creá otra (parte A) y pegala en el punto 2.
     - `rate limit`: se llegó al tope por hora. Punto 5.
     - Si la persona manda una captura, el **Detalle** que figura debajo del error dice lo mismo: `429 over_email_send_rate_limit` es el tope por hora, `500` es que Gmail no aceptó el envío, `403 otp_expired` es un código viejo o mal escrito, `sin respuesta` es la conexión de esa persona.
  2. Si no hay ningún error, el mail salió: buscalo en **Spam** y en **Promociones**, y en **Enviados** de la casilla de MOVE.
  3. Si llega un enlace en vez de un código, falta la plantilla **Confirm sign up**, que es la del primer ingreso. Punto 3.

Mientras tanto, cualquiera con Gmail puede entrar con Google: es la misma cuenta.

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
   - **Authorized JavaScript origins:** `https://joaquinalva-wq.github.io`, sin `/move`.
   - **Authorized redirect URIs:** la *Callback URL* que copiaste de Supabase.
   - Al crear, Google muestra **Client ID** y **Client secret**.
5. Volvé a la pestaña de Supabase, activá Google, pegá los dos datos y guardá.
6. En Google, **Branding** (*Información de la marca*), completá y guardá:

   | Campo | Valor |
   |---|---|
   | Página principal de la aplicación | `https://joaquinalva-wq.github.io/move/` |
   | Política de Privacidad | `https://joaquinalva-wq.github.io/move/privacidad` |
   | Condiciones del Servicio | `https://joaquinalva-wq.github.io/move/bases` |
   | Dominios autorizados | `joaquinalva-wq.github.io`, sin `https://` ni `/move`. Si ya figura uno de `supabase.co`, dejalo. |
   | Contacto del desarrollador | la casilla de MOVE |

7. **Audience** (*Público*) **> Publish app** (*Publicar app*), para que pueda entrar cualquiera. Sin el punto 6, el botón aparece gris.

**Comprobación.** Cerrá sesión en MOVE y entrá con Google.

> Es normal que Google diga "Ir a abcdefgh.supabase.co". Solo cambia con un dominio propio en Supabase, que es pago.

## G. Tu panel de administración

Primero entrá al sitio y creá tu alias. Después, en el **SQL Editor** de Supabase, con tu mail:

```sql
update app.perfiles set es_admin = true
where id = (select id from auth.users where email = 'TU-MAIL-ACA');
```

Volvé a cargar el sitio: en **Yo** aparece **Administración**. Nadie puede darse ese permiso desde la web.

## H. Avisos en el celular, recordatorio por mail y copia de respaldo

Un solo script de Google hace las tres cosas. Hasta terminar esta parte, la app no ofrece activar avisos.

1. Abrí una **ventana InPrivate o de incógnito** (Ctrl+Shift+N), entrá a <https://script.google.com> solo con la casilla de MOVE y creá un proyecto llamado `MOVE avisos`. Hacé toda esta parte en esa ventana.

   > **¿"No se puede abrir el archivo en estos momentos"?** Es un problema conocido de Google cuando hay varias cuentas abiertas en el mismo navegador. Con la ventana privada y una sola cuenta se evita.

2. Borrá lo que trae y pegá el contenido de [recordatorio.gs](../apps-script/recordatorio.gs).
3. Completá arriba de todo `SUPABASE_URL`, `CLAVE_PUBLICA` y `SITIO` (`https://joaquinalva-wq.github.io/move`, sin barra final). Guardá.
4. Elegí la función **preparar** y tocá **Ejecutar**. Google va a pedir permiso; como el script es tuyo, avisa que no está verificado: **Configuración avanzada > Ir a MOVE avisos**.
5. El registro muestra una línea que empieza con `insert into app.ajustes`. Copiala entera, pegala en el SQL Editor de Supabase y **Run**.
6. Elegí **probarConmigo** y **Ejecutar**: te llega un mail de ejemplo y en el Drive de la casilla aparece la carpeta **MOVE · copias de respaldo**, con la de hoy.
7. En el celular, entrá a MOVE > **Yo > Ajustes > Avisos en el celular > Activar avisos**. Aparece en el momento la frase del día.

### Si el script ya estaba andando: actualizarlo

Publicar MOVE no actualiza el script de Google: cuando cambia [recordatorio.gs](../apps-script/recordatorio.gs) hay que pegarlo de nuevo. **Primero la base** (`actualizar-0008.sql`, parte C) y después esto.

1. En la ventana de incógnito, con la casilla de MOVE, abrí `MOVE avisos` y copiá en un bloc de notas las líneas `SUPABASE_URL`, `CLAVE_PUBLICA` y `SITIO`.
2. Borrá todo el código, pegá el nuevo, volvé a poner esas tres líneas en su lugar y guardá.
3. Elegí **probarConmigo** y **Ejecutar**. **No hace falta `preparar`:** la clave ya está guardada.
4. Google pide un permiso nuevo, el de **Drive**, para guardar las copias. Aceptalo como la primera vez: **Configuración avanzada > Ir a MOVE avisos**. Hasta que lo aceptes, el script no manda nada.
5. **Comprobación:** llega el mail con el botón **Cargar y sumar calorías**, y en el Drive de la casilla está la carpeta **MOVE · copias de respaldo** con un archivo de hoy.

### Cuándo manda

El script revisa cada diez minutos:

- **Avisos al celular.** Cada persona elige cuáles quiere en **Yo > Ajustes**:
  - **Te escribieron** y **Alguien se suma a tu plan:** entre los dos, tres por día como máximo y nunca de 22 a 8.
  - **Tu plan empieza en una hora.**
  - **La frase del día,** en el horario elegido (mañana, mediodía o tarde): textual, de un deportista argentino. Son 24 y después vuelven a empezar.
- **Mail:** solo a quien no cargó nada ese día, entre las 18 y las 21 de donde vive.
- **Copia de respaldo:** una por día, en el Drive de la casilla. Se conservan 14.

> **En iPhone** los avisos existen desde iOS 16.4 y solo con MOVE fijada en el inicio. La app lo explica. Al abrirla desde ahí por primera vez hay que ingresar de nuevo y activar los avisos **ahí**, no en Safari. Si el ícono abre Safari con la barra de direcciones, hay que borrarlo y fijarlo de nuevo con «Abrir como app web» prendido.
> **Límite del mail:** una cuenta gratuita de Gmail manda hasta 100 por día. Si hay más personas que cupo, van rotando. Los avisos al celular no gastan ese cupo.

## I. Prueba final, antes de mandar el enlace

- [ ] Ingresar con código y con Google.
- [ ] Cargar una actividad y ver el festejo con las calorías.
- [ ] Con dos cuentas, desde dos celulares: compartir el código, sumarse y confirmar: queda «hecho juntos».
- [ ] Cerrar la app del todo, abrirla desde el ícono y ver que no pide el mail.
- [ ] Crear un grupo privado, mandar el enlace por WhatsApp (tiene que verse con imagen) y entrar desde la otra cuenta: queda adentro solo.
- [ ] En el grupo, ver la novedad del otro y aplaudirla.
- [ ] Ver el ranking público y el panel de administración.
- [ ] Fijar MOVE en el inicio en un Android y en un iPhone, y activar los avisos en los dos.
- [ ] Con dos cuentas: mandar un mensaje con la otra app cerrada y ver que el aviso llega en unos diez minutos y abre la charla.
- [ ] Al día siguiente, confirmar que el aviso llegó solo y que es otro.
- [ ] Abrir las bases y la privacidad y confirmar que figuran el titular y el contacto.

## J. El piloto

1. Creá el grupo privado y mandá **el enlace del grupo**, no el de la portada: quien entra queda adentro sin buscar nada.
2. Empezá con dos o tres personas un par de días y después sumá al resto.
3. Pediles que entren con Google: es más rápido y no gasta mails.

Un mensaje posible:

> Estoy probando MOVE: cargás lo que te moviste, suma calorías y competimos en el grupo. Entrá por acá, tarda un minuto. Cuando te lo ofrezca, dejala fijada en el inicio del celular.

## K. Garmin, para quien tenga uno

Es opcional. El tutorial está dentro de MOVE, en el Inicio y en el menú, **Vincular reloj**, y también desde **Cargar**. Hace falta la `actualizar-0007.sql` (parte C). No necesitás tener un Garmin.

### Para que todos lo conecten desde el celular

Lo hacés vos una sola vez, en la computadora. Después, cada persona lo conecta desde el celular en dos pasos: crea su clave en Garmin y la pega. Mientras no lo hagas, cada una necesita una computadora.

1. En MOVE, con tu cuenta administradora: **Vincular reloj > Para quien administra > Copiar el programa**.
2. En una ventana privada, entrá solo con la cuenta de Google de MOVE y abrí <https://script.new>. Borrá lo que trae, pegá, poné **MOVE** como nombre del proyecto y guardá.
3. **Compartir** > en acceso general, **Cualquier persona con el enlace** y **Lector**. Sin esto conecta, pero después no se actualiza solo. No agregues editores.
4. **Implementar > Nueva implementación > Aplicación web**. En **Ejecutar como**, **Usuario que accede a la aplicación web**. En **Quién tiene acceso**, **Cualquier usuario con cuenta de Google**. Tocá **Implementar** y copiá la dirección que termina en `/exec`.
5. Abrí esa dirección y autorizá: **Configuración avanzada > Ir a MOVE**, con todas las casillas marcadas. Tiene que decir **Entrá desde MOVE**. Google pide los permisos en otra ventana: si la primera queda en *Waiting for authorization*, buscala detrás; si ya los diste, recargá la página.
6. Pasale la dirección al asistente: va en `garmin`, en `src/marca.ts`, y al publicar aparece el camino corto.

Google avisa que no verificó la aplicación. Es normal en un programa propio, y admite unas 100 personas. Para más hace falta la verificación de Google o el acceso de Garmin de más abajo.

Si el programa cambia: pegá el nuevo en el mismo proyecto y usá **Implementar > Administrar implementaciones > Editar > Nueva versión**. Así la dirección no cambia.

### Cómo anda

- **Qué suma:** deporte, día, tiempo e intensidad de cada actividad de más de cinco minutos, **desde el día que se inscribió**. Mira cada hora. Si ya la había cargado a mano, no se repite.
- **Qué no ve MOVE:** la clave de Garmin, el recorrido ni las pulsaciones.
- **Cuándo vuelve a hacer algo:** al vencer la clave, como mucho al año. La pantalla lo avisa y explica cómo renovarla.
- **Otros relojes:** en **Cargar > Traer de tu reloj** se elige el archivo de la actividad (FIT, TCX o GPX).

> **Todavía no se probó con un Garmin de verdad.** Pedile a la primera persona que lo conecte que te mande una captura si algo no coincide, sin que se vea su clave.

### Para que sea con un solo toque

Garmin tiene un acceso gratuito para organizaciones, de hasta 1.000 personas (**Starter**), pero hay que pedirlo y esperar que lo aprueben: <https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/>. Si lo aprueban, falta programar esa conexión. La clave personal es para uso no comercial: si vas a vender MOVE a empresas, este es el camino.

## L. Después del piloto: repositorio privado

Con el plan gratuito, al volver privado el repositorio **GitHub Pages se despublica**. El orden es:

1. Publicar en Cloudflare (ya está preparado en `wrangler.jsonc` y admite repositorio privado): <https://dash.cloudflare.com>, **Workers & Pages > Create application > GitHub**, repositorio `move`, nombre `move`, **Build command** `npm run build`, **Deploy command** `npx wrangler deploy`. En **Build variables** van las dos de la parte D más `SITIO`, con la dirección nueva sin barra final.
2. Cambiar la dirección en E.1, F.4, F.6 y H.3.
3. Probar la dirección nueva, avisar a todos y recién ahí pasar el repositorio a privado.

Los datos no se tocan: siguen en Supabase. **Sí cambia para cada persona:** tiene que ingresar otra vez, volver a fijar la app y activar de nuevo los avisos, porque para el celular es otro sitio. Con un dominio propio desde el principio, eso no pasa.

## Mantenimiento

| Tema | Qué saber |
|---|---|
| **Copias de seguridad** | Automáticas, una por día, en el Drive de la casilla de MOVE: carpeta **MOVE · copias de respaldo**. Tienen los mails de todos: no la compartas. Mirá una vez por mes que haya una reciente. |
| **Pausa por falta de uso** | Supabase pausa los proyectos gratuitos con muy poca actividad durante 7 días y avisa antes por mail. La consulta del script, cada diez minutos, debería alcanzar para evitarlo. Si pasa: entrar y tocar **Resume project**. |
| **Cambios en la base** | Lo ya instalado no se edita más. Cada cambio nuevo trae un archivo `supabase/actualizar-....sql` que se pega una vez, como en la parte C. |
| **Clave de Garmin** | La tiene y la renueva cada persona. La app avisa si dejó de llegar señal. |
| **No ejecutar otra vez** | `preparar` se puede repetir (hay que pegar la línea nueva), pero no borres las *Propiedades del script*: ahí está la clave de los avisos y todos los celulares dejarían de recibirlos. |

### Recuperar una copia

Vuelve a poner lo que falte, sin pisar ni borrar lo que está. **Pedile a Claude que te acompañe:** está probado en una base de prueba, todavía no en un Supabase real.

1. Si se perdió el proyecto entero, repetí las partes B y C para tener una base nueva. Si solo se borró algo, seguí en la misma.
2. En el Drive de la casilla, bajá la copia que quieras, abrila con el Bloc de notas y copiá todo.
3. En el **SQL Editor**, pegá esto con la copia en el lugar indicado y tocá **Run**:

   ```sql
   select app.restaurar($copia$ PEGAR ACÁ $copia$::jsonb);
   ```

4. Muestra cuántas filas volvieron de cada cosa. Si alguien había eliminado su cuenta después de esa copia, vuelve a aparecer: hay que eliminarla otra vez.
5. En un proyecto nuevo hay que repetir además las partes D.2, E, F.4 y H, y cada persona entra con el mismo mail de siempre.

No vuelven los mensajes entre personas ni los avisos activados: a propósito, no están en la copia. Si la copia es muy grande, el SQL Editor puede no aceptarla y hay que cargarla de otra forma.

## Fuentes de esta guía

Consultadas en diciembre de 2026. Los nombres de los botones pueden cambiar:
[Google en Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google) ·
[SMTP](https://supabase.com/docs/guides/auth/auth-smtp) ·
[código por mail](https://supabase.com/docs/guides/auth/auth-email-passwordless) ·
[claves](https://supabase.com/docs/guides/api/api-keys) ·
[pausa](https://supabase.com/docs/guides/platform/free-project-pausing) ·
[publicación en GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) ·
[repositorio público o privado](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) ·
[publicación en Cloudflare](https://developers.cloudflare.com/workers/ci-cd/builds/) ·
[límites de Apps Script](https://developers.google.com/apps-script/guides/services/quotas) ·
[contraseñas de aplicación](https://support.google.com/accounts/answer/185833) ·
[clave personal de Garmin](https://developer.garmin.com/gc-developer-program/personal/personal-api/) ·
[programa de Garmin](https://developer.garmin.com/gc-developer-program/overview/)
