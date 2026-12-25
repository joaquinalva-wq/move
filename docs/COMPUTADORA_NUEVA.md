# Seguir MOVE desde otra computadora

Todo lo necesario está en GitHub: código, base de datos, decisiones y guías. Una vez publicado, el sitio sigue andando aunque esta computadora se apague.

## A. Antes de entregar la computadora vieja

1. Confirmá que podés entrar **desde el celular** a cada cuenta, con contraseña y verificación en dos pasos en un teléfono tuyo:

   | Cuenta | Para qué |
   |---|---|
   | Claude | Seguir trabajando. Es la misma cuenta en las dos computadoras. |
   | GitHub (`joaquinalva-wq`) | El código |
   | Gmail de MOVE | Mails, Supabase, Google y Apps Script |
   | Cloudflare | El sitio publicado |

2. No borres nada hasta terminar la parte B.

## B. En la computadora nueva (Windows)

1. Instalá **Claude** (<https://claude.com/download>), **Git** (<https://git-scm.com/download/win>) y **Node.js LTS** (<https://nodejs.org>), con las opciones que vienen marcadas.
2. Abrí PowerShell y descargá el proyecto. No uses una carpeta de OneDrive ni de Drive: traban los archivos mientras se compila.

   ```powershell
   git clone https://github.com/joaquinalva-wq/move.git C:\Proyectos\move
   ```

   Se abre el navegador para entrar a GitHub.
3. Abrí Claude, pestaña **Code**, elegí `C:\Proyectos\move` y mandale esto:

   > Es una computadora nueva. Leé CLAUDE.md, instalá las dependencias, corré las pruebas y la compilación, verificá que tenés permiso para subir a GitHub sin subir nada, y mostrame el sitio.

4. Si pide tu nombre y mail para guardar cambios, son los de tu cuenta de GitHub.

No hay claves que trasladar: MOVE arranca en modo prueba sin ninguna. Si querés que esa computadora use los datos reales, copiá `.env.example` como `.env.local` y completá los dos valores públicos.

## C. Cuando la nueva ya funciona

1. En la vieja, cerrá sesión en Claude, GitHub, Google, Supabase y Cloudflare.
2. En GitHub, **Settings > Applications**, quitá los accesos que no reconozcas.
3. Recién ahí, restaurá Windows o entregala.

## Qué no se traslada

- **Las conversaciones de Claude Code.** Por eso las decisiones están escritas en [PRODUCT_SPEC](PRODUCT_SPEC.md) y [DECISIONS](DECISIONS.md).
- **Tu carpeta personal `.claude`** (`C:\Users\tu-usuario\.claude`): instrucciones generales, memoria y skills de diseño. Si las querés, copiá `CLAUDE.md`, `memory` y `skills`. No copies `.credentials.json`.
- **Los datos del modo prueba**, que viven en el navegador.
- **Tus otros proyectos.** Cada uno se pasa aparte.

La copia en Drive es un respaldo: para trabajar, usá siempre la de GitHub.
