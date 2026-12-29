import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check, ClipboardCopy, KeyRound, Monitor, X } from 'lucide-react'
import { hacer, MODO_PRUEBA, refrescar, rpc, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { avisar, Boton, Confirmar, copiar, cuando, Desplegable, Fallo, fecha, fmt, guardado, horas, plural } from '../comunes'
import { Figura, Icono, poseDe } from '../Figura'
import { armarConector } from '../conector'
import { MARCA } from '../marca'
import type { Actividad } from './Inicio'

interface Reloj { desde: string; creado: string | null; visto: string | null; traidas: number; ultima: Actividad | null }
const CLAVES = 'https://connect.garmin.com/app/settings/personalApiToken', GUIONES = 'https://script.google.com/home'
/** El programa de Google, completo. Sin código es el que se publica como página para todos. */
const programa = async (codigo: string) => armarConector((await import('../../apps-script/garmin.gs?raw')).default, import.meta.env.VITE_SUPABASE_URL ?? '', import.meta.env.VITE_SUPABASE_CLAVE_PUBLICA ?? '', codigo)
const Afuera = ({ a, clase = 'b-suave', children }: { a: string; clase?: string; children: ReactNode }) => <a className={'b ' + clase} href={a} target="_blank" rel="noopener">{children}<ArrowUpRight /></a>

export default function Garmin() {
  const yo = useYo(), base = yo.reloj !== undefined, { datos: r, error, recargar } = useDatos<Reloj>(base ? 'mi_reloj' : null)
  const esperando = !!r?.creado && !r.visto, conectado = !!r?.visto, antes = useRef<boolean>(undefined), dias = r?.visto ? Math.floor((Date.now() - new Date(r.visto).getTime()) / 864e5) : 0
  // Mientras se espera la primera señal se consulta seguido, para que la pantalla cambie sola.
  useEffect(() => {
    if (!esperando) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') recargar() }, 5000)
    return () => clearInterval(t)
  }, [esperando, recargar])
  useEffect(() => { if (conectado) usar(null) }, [conectado])
  useEffect(() => { if (r && conectado && antes.current === false) { avisar('Garmin conectado'); refrescar() } if (r) antes.current = conectado }, [r, conectado])
  if (error && !r) return <Fallo error={error} recargar={recargar} />
  return <div className="garmin">
    <header className="g-tapa"><div>
      <h1>{dias >= 2 ? 'Reconectá tu Garmin' : conectado ? 'Tu Garmin suma solo' : 'Vinculá tu reloj'}</h1>
      <p>{dias >= 2 ? 'Lo que grabaste mientras tanto no se pierde: se suma al volver la señal.' : conectado ? `Grabás en el reloj y aparece en ${MARCA.nombre} en el transcurso de la hora.` : `Con un Garmin se hace una sola vez y después suma solo. Con otro reloj, subís el archivo de cada actividad: está más abajo.`}</p>
    </div><Figura pose="correr" rastro={4} sobre="negro" /></header>
    <div className="ancho-app">
      {r && conectado && <Conectado r={r} dias={dias} />}
      {base && r && !conectado && (MARCA.garmin
        ? <><DesdeElCelular esperando={esperando} /><Desplegable id="garmin-propio" titulo="Con tu propio programa" dato="En una computadora"><Pasos esperando={esperando} /></Desplegable></>
        : <Pasos esperando={esperando} />)}
      {!conectado && <Viaja desde={r?.desde} />}
      {!base && <section><h2>Todavía no está disponible</h2><p>La conexión automática se habilita en breve. Mientras tanto podés traer cada actividad con su archivo.</p>{yo.es_admin && <p className="nota">Administrás {MARCA.nombre}: falta pegar la última actualización de la base. <a href={MARCA.repo + '/blob/main/docs/PUESTA_EN_MARCHA.md'} target="_blank" rel="noopener">Ver la guía</a>.</p>}</section>}
      {conectado && <Viaja desde={r?.desde} />}
      <PorArchivo />
      {yo.es_admin && base && <ParaTodos />}
    </div>
  </div>
}

function Conectado({ r, dias }: { r: Reloj; dias: number }) {
  const { id } = useYo(), [cortar, setCortar] = useState(false), u = r.ultima
  return <>
    {dias >= 2 && <section className="g-aviso" role="alert"><h2>Hace {dias} días que no hay señal</h2><p>Lo más probable es que haya vencido tu clave de Garmin.{MARCA.garmin ? ' Se arregla en dos pasos, desde el celular.' : ' Se renueva en tres pasos:'}</p>
      {MARCA.garmin ? <div className="fila"><Boton hacer={() => empezar(id)}>Volver a conectar</Boton></div> : <><ol className="pasos-texto"><li>Creá otra clave en Garmin y copiala.</li><li>Abrí tu conector en Google y reemplazá la anterior, entre las comillas de <code>CLAVE_GARMIN</code>.</li><li>Guardá y tocá Ejecutar.</li></ol>
      <div className="fila"><Afuera a={CLAVES}>Crear otra clave</Afuera><Afuera a={GUIONES}>Abrir mi conector</Afuera></div></>}</section>}
    <section><h2>{r.traidas ? plural(r.traidas, 'actividad sumada', 'actividades sumadas') : 'Listo para la próxima'}</h2>
      {u ? <ul className="lista"><li><Icono pose={poseDe(u.deporte, u.pose)} /><span><b>{u.nombre}</b><small>{cuando(u.fecha, new Date().toLocaleDateString('sv'))}, {horas(u.minutos)}</small></span><em>+{fmt(u.xp)}</em></li></ul>
        : <p>No había nada grabado desde que te sumaste. La próxima actividad de más de cinco minutos aparece sola.</p>}
      <p className="nota">Si algo no salió como fue, lo corregís o lo borrás desde <A href="/yo">tu historial</A>. Lo que borrás no vuelve a aparecer.</p>
      <div className="g-cortar"><Boton tipo="texto" onClick={() => setCortar(true)}>Desconectar mi Garmin</Boton></div></section>
    {cortar && <Confirmar titulo="Desconectar tu Garmin" texto="Deja de sumar solo. Lo que ya sumaste queda. Para volver a conectarlo se empieza de nuevo." si="Desconectar" hacer={async () => { await hacer('desconectar_reloj'); usar(null); avisar('Garmin desconectado') }} alCerrar={() => setCortar(false)} />}
  </>
}

const Viaja = ({ desde }: { desde?: string }) => <section className="g-viaja"><h2>Qué llega y qué no</h2>
  <div><ul><li><Check /><span><b>Qué deporte hiciste</b> y qué día</span></li><li><Check /><span><b>Cuánto tiempo</b> y a qué velocidad o con cuántos vatios</span></li><li><Check /><span><b>Con qué intensidad:</b> suave, media o fuerte, según tus pulsaciones</span></li></ul>
    <ul><li><X /><span>Ni tu recorrido ni el lugar</span></li><li><X /><span>Ni tus pulsaciones, ni tu sueño, ni tu peso</span></li><li><X /><span>Ni tu usuario ni tu clave de Garmin</span></li></ul></div>
  <p>Cuenta {desde ? <>desde el <b>{fecha(desde, { day: 'numeric', month: 'long', year: 'numeric' })}</b>, el día que te sumaste</> : 'desde el día que te sumaste'}. Lo anterior no entra: en el ranking todos arrancan de cero.</p>
</section>

/** El código del enlace en uso: lo sabe solo este dispositivo y va con la cuenta, por si dos personas comparten el teléfono. */
let enUso: string | null = null
const enlaceEnUso = (id: string) => [enUso, guardado.leer('reloj')].find(x => x?.startsWith(id + ' '))?.split(' ')[1]
const usar = (x: string | null) => { enUso = x; guardado.poner('reloj', x) }

/** Pide un enlace nuevo. El anterior deja de servir. */
async function empezar(id: string) {
  usar(id + ' ' + (await rpc<{ codigo: string }>('conectar_reloj')).codigo); refrescar()
}

/** El camino de todos: dos pasos, sin computadora. La clave se pega en una página que corre en la cuenta de Google de cada persona. */
function DesdeElCelular({ esperando }: { esperando: boolean }) {
  const { id } = useYo(), codigo = esperando ? enlaceEnUso(id) : null
  if (!codigo) return <section><h2>Dos pasos, desde el celular</h2>
    <p>Creás una clave en Garmin y la pegás en una página de Google. Se hace una vez y dura hasta un año. Necesitás tu usuario de Garmin y una cuenta de Google, mejor si es personal.</p>
    <div><Boton tipo="xp" hacer={() => empezar(id)}>Empezar</Boton></div>
    {esperando && <p className="nota">Ya habías empezado en otro dispositivo. Podés terminar allá o empezar de nuevo acá: el enlace anterior deja de servir.</p>}</section>
  return <section><h2>Dos pasos, desde el celular</h2>
    {MODO_PRUEBA && <p className="nota">Estás en modo prueba: podés recorrer los pasos, pero la conexión funciona solo en la app publicada.</p>}
    <ol className="g-pasos">
      <li><h3>Copiá tu clave de Garmin</h3><p>Entrá con tu usuario, tocá <b>Create Key</b>, aceptá las condiciones, elegí un año de duración y copiá la clave. Garmin la muestra una sola vez.</p>
        <div><Afuera a={CLAVES}><KeyRound />Crear mi clave</Afuera></div></li>
      <li><h3>Pegala en Google</h3><p>Elegí tu cuenta. Google va a avisar que no verificó la aplicación: tocá <b>Configuración avanzada</b> y después <b>Ir a {MARCA.nombre}</b>. Marcá las dos casillas, permití y pegá la clave.</p>
        <div><Afuera a={MARCA.garmin + '?codigo=' + codigo} clase="b-xp">Conectar con Google</Afuera></div>
        <p>¿Diste los permisos y quedó en <b>Waiting for authorization</b>? Cerrá esa página, volvé acá y tocá otra vez <b>Conectar con Google</b>.</p>
        <p className="nota">La clave queda guardada en tu cuenta de Google. A {MARCA.nombre} no llega, y no se la mandes a nadie.</p></li>
    </ol>
    <Estado va>Cuando termines, volvé a esta pantalla: cambia sola.</Estado>
    <details className="g-ayuda"><summary>Algo no salió</summary><dl>
      <dt>En vez de la página de Garmin se abrió su app</dt><dd>Volvé acá, mantené apretado «Crear mi clave» y elegí abrirlo en una pestaña nueva.</dd>
      <dt>Queda en «Waiting for authorization» y nunca me pidió permisos</dt><dd>Google los pide en otra ventana: buscala entre las pestañas abiertas. Si no está, el navegador la bloqueó: permití las ventanas emergentes y tocá de nuevo «Conectar con Google».</dd>
      <dt>Google dice que no se puede abrir el archivo</dt><dd>Pasa cuando hay varias cuentas de Google abiertas. Mantené apretado «Conectar con Google», abrilo en una ventana privada y entrá con una sola.</dd>
      <dt>Google no me deja autorizarlo</dt><dd>Pasa con algunas cuentas del trabajo o la escuela. Usá una personal: no hace falta que sea la misma de {MARCA.nombre}.</dd>
      <dt>Dice que Garmin no aceptó la clave</dt><dd>Se copió incompleta. Si ya no la tenés, creá otra: la anterior se puede borrar ahí mismo.</dd>
      <dt>Dice que el enlace ya no sirve</dt><dd>Se pidió otro después. <Boton tipo="texto" hacer={async () => { await empezar(id); avisar('Enlace nuevo listo') }}>Pedir un enlace nuevo</Boton></dd>
      <dt>Se conectó, pero falta una actividad</dt><dd>{FALTA}</dd>
      <dt>Somos dos con la misma cuenta de Google</dt><dd>Cada cuenta de Google sirve para un solo Garmin. Usá otra.</dd>
    </dl><Escribinos /></details>
  </section>
}

const FALTA = `Entran las de más de cinco minutos, desde el día que te sumaste, de deportes que están en ${MARCA.nombre}. Si ya la habías cargado a mano, no se repite.`
const Escribinos = () => <p>¿Otra cosa? Escribinos a <button className="enlace" onClick={() => copiar(MARCA.contacto)}>{MARCA.contacto}</button> con una captura en la que no se vea tu clave.</p>
const Estado = ({ va, children }: { va: boolean; children: ReactNode }) => <div className="g-estado" data-va={va || undefined} role="status"><Figura pose={va ? 'correr' : 'yoga'} /><p><b>{va ? 'Esperando la primera señal de tu Garmin' : 'Acá vas a ver cuando se conecte'}</b><small>{children}</small></p></div>

/** Solo para quien administra: el programa que se publica una vez para que todos conecten su Garmin desde el celular. */
function ParaTodos() {
  const [texto, setTexto] = useState('')
  const preparar = async () => {
    const t = texto || await programa(''); setTexto(t)
    try { await navigator.clipboard.writeText(t); avisar('Programa copiado') } catch { avisar('El programa está listo. Tocá el botón otra vez para copiarlo.') }
  }
  return <Desplegable id="garmin-todos" titulo="Para quien administra" dato={MARCA.garmin ? 'Página publicada' : 'Falta publicar'}>
    <p>{MARCA.garmin ? 'La página que conecta los Garmin está publicada. Si cambia el programa, se copia de nuevo y se publica una versión nueva.' : 'Publicá una sola vez este programa en la cuenta de Google de MOVE y todos van a poder conectar su Garmin desde el celular.'} El paso a paso está en la <a href={MARCA.repo + '/blob/main/docs/PUESTA_EN_MARCHA.md#k-garmin-para-quien-tenga-uno'} target="_blank" rel="noopener">parte K de la guía</a>.</p>
    <div className="fila"><Boton tipo="suave" hacer={preparar}><ClipboardCopy />Copiar el programa</Boton><Afuera a="https://script.new">Abrir Google Apps Script</Afuera></div>
  </Desplegable>
}

function Pasos({ esperando }: { esperando: boolean }) {
  const [texto, setTexto] = useState('')
  const preparar = async () => {
    let t = texto
    if (!t) {
      t = await programa((await rpc<{ codigo: string }>('conectar_reloj')).codigo); setTexto(t); usar(null); refrescar()
    }
    // Algunos navegadores solo dejan copiar enseguida del toque: si no se pudo, el texto ya está listo para el segundo.
    try { await navigator.clipboard.writeText(t); avisar('Conector copiado. Ahora, el paso 2.') } catch { avisar('Tu conector está listo. Tocá el botón otra vez para copiarlo.') }
  }
  return <section><h2>Paso a paso</h2>
    <p className="g-compu"><Monitor /><span><b>Hacelo en una computadora.</b> Entrá a {MARCA.nombre} con el mismo mail y volvé a esta pantalla: Yo, Vincular tu reloj inteligente. Vas a necesitar tu cuenta de Garmin y una de Google, mejor si es personal: las del trabajo o la escuela a veces no lo permiten.</span></p>
    {MODO_PRUEBA && <p className="nota">Estás en modo prueba: podés recorrer los pasos, pero la conexión funciona solo en la app publicada.</p>}
    <ol className="g-pasos">
      <li><h3>Copiá tu conector</h3><p>Es un programa chico, hecho para vos. Va a correr en tu cuenta de Google y le pregunta a Garmin, cada hora, si hay algo nuevo.</p>
        <div><Boton tipo="xp" hacer={preparar}><ClipboardCopy />{texto ? 'Copiar otra vez' : 'Copiar mi conector'}</Boton></div>
        {esperando && !texto && <p className="nota">Ya habías copiado uno. Si lo pegaste, seguí con el paso 3. Si copiás de nuevo, el anterior deja de servir.</p>}</li>
      <li><h3>Pegalo en Google</h3><p>Se abre un proyecto vacío. Borrá las líneas que trae, pegá tu conector y guardá con el ícono del disquete.</p>
        <div><Afuera a="https://script.new">Abrir Google Apps Script</Afuera></div></li>
      <li><h3>Creá tu clave en Garmin</h3><p>Tocá <b>Create Key</b>, aceptá las condiciones, elegí un año de duración y copiá la clave. Garmin la muestra una sola vez.</p>
        <div><Afuera a={CLAVES}>Crear mi clave</Afuera></div></li>
      <li><h3>Poné la clave en su lugar</h3><p>En tu conector, cerca del comienzo, está esta línea. Pegá la clave entre las comillas y guardá otra vez.</p>
        <pre className="g-codigo"><code>const CLAVE_GARMIN = '<mark>tu clave</mark>'</code></pre>
        <p className="nota">La clave queda en tu cuenta de Google. No se la mandes a nadie, tampoco a nosotros.</p></li>
      <li><h3>Ejecutalo una vez</h3><p>Arriba tiene que decir <b>conectar</b>. Tocá <b>Ejecutar</b> y después <b>Revisar permisos</b>.</p>
        <p>Google va a avisar que no verificó la aplicación. Es lo normal con un programa propio: el que lo autoriza y el que lo usa sos vos. Tocá <b>Configuración avanzada</b>, <b>Ir a Proyecto sin título</b> y <b>Permitir</b>.</p></li>
    </ol>
    <Estado va={esperando}>{esperando ? 'Dejá esta pantalla abierta: cambia sola cuando llega.' : 'Empezá por el paso 1.'}</Estado>
    <details className="g-ayuda"><summary>Algo no salió</summary><dl>
      <dt>Dice que falta la clave de Garmin</dt><dd>La línea del paso 4 quedó vacía, o faltó guardar antes de ejecutar.</dd>
      <dt>Dice que Garmin no aceptó la clave</dt><dd>Se copió incompleta o venció. Creá otra, reemplazala y ejecutá de nuevo.</dd>
      <dt>Marca un error de sintaxis</dt><dd>El conector no se pegó entero o quedó algo de lo que había antes. Borrá todo y volvé a los pasos 1 y 2.</dd>
      <dt>Terminó bien, pero falta una actividad</dt><dd>{FALTA}</dd>
      <dt>Google no me deja autorizarlo</dt><dd>Pasa con algunas cuentas del trabajo o la escuela. Usá una personal: no hace falta que sea la misma de {MARCA.nombre}.</dd>
    </dl><Escribinos /></details>
  </section>
}

const PorArchivo = () => <section><h2>Sin conectar nada</h2><p>También podés traer una actividad con su archivo. Sirve con Garmin y con cualquier reloj que exporte en FIT, TCX o GPX.</p>
  <ol className="pasos-texto"><li>Exportá el archivo desde la app o la página de tu reloj. Garmin lo permite solo en su página, <a href="https://connect.garmin.com/app/activities" target="_blank" rel="noopener">connect.garmin.com</a>, en una computadora: abrí la actividad y buscá exportar en su menú.</li><li>En {MARCA.nombre}, tocá «Traer de tu reloj» y elegí ese archivo. No hace falta descomprimirlo.</li></ol>
  <div><A href="/cargar" className="b b-suave">Ir a cargar</A></div></section>
