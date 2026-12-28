import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Check, ClipboardCopy, Monitor, X } from 'lucide-react'
import { hacer, MODO_PRUEBA, refrescar, rpc, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { avisar, Boton, Confirmar, copiar, cuando, Fallo, fecha, fmt, horas, plural } from '../comunes'
import { Figura, Icono, poseDe } from '../Figura'
import { armarConector } from '../conector'
import { MARCA } from '../marca'
import type { Actividad } from './Inicio'

interface Reloj { desde: string; creado: string | null; visto: string | null; traidas: number; ultima: Actividad | null }
const CLAVES = 'https://connect.garmin.com/app/settings/personalApiToken', GUIONES = 'https://script.google.com/home'
const Afuera = ({ a, children }: { a: string; children: ReactNode }) => <a className="b b-suave" href={a} target="_blank" rel="noopener">{children}<ArrowUpRight /></a>

export default function Garmin() {
  const yo = useYo(), base = yo.reloj !== undefined, { datos: r, error, recargar } = useDatos<Reloj>(base ? 'mi_reloj' : null)
  const esperando = !!r?.creado && !r.visto, conectado = !!r?.visto, antes = useRef<boolean>(undefined), dias = r?.visto ? Math.floor((Date.now() - new Date(r.visto).getTime()) / 864e5) : 0
  // Mientras se espera la primera señal se consulta seguido, para que la pantalla cambie sola.
  useEffect(() => {
    if (!esperando) return
    const t = setInterval(() => { if (document.visibilityState === 'visible') recargar() }, 5000)
    return () => clearInterval(t)
  }, [esperando, recargar])
  useEffect(() => { if (r && conectado && antes.current === false) { avisar('Garmin conectado'); refrescar() } if (r) antes.current = conectado }, [r, conectado])
  if (error && !r) return <Fallo error={error} recargar={recargar} />
  return <div className="garmin">
    <header className="g-tapa"><div>
      <h1>{dias >= 2 ? 'Reconectá tu Garmin' : conectado ? 'Tu Garmin suma solo' : 'Vinculá tu reloj'}</h1>
      <p>{dias >= 2 ? 'Lo que grabaste mientras tanto no se pierde: se suma al volver la señal.' : conectado ? `Grabás en el reloj y aparece en ${MARCA.nombre} en el transcurso de la hora.` : `Con un Garmin se hace una sola vez y después suma solo. Con otro reloj, subís el archivo de cada actividad: está más abajo.`}</p>
    </div><Figura pose="correr" rastro={4} sobre="negro" /></header>
    <div className="ancho-app">
      {r && conectado && <Conectado r={r} dias={dias} />}
      {!conectado && <Viaja desde={r?.desde} />}
      {base && r && !conectado && <Pasos esperando={esperando} />}
      {!base && <section><h2>Todavía no está disponible</h2><p>La conexión automática se habilita en breve. Mientras tanto podés traer cada actividad con su archivo.</p>{yo.es_admin && <p className="nota">Administrás {MARCA.nombre}: falta pegar la última actualización de la base. <a href={MARCA.repo + '/blob/main/docs/PUESTA_EN_MARCHA.md'} target="_blank" rel="noopener">Ver la guía</a>.</p>}</section>}
      {conectado && <Viaja desde={r?.desde} />}
      <PorArchivo />
    </div>
  </div>
}

function Conectado({ r, dias }: { r: Reloj; dias: number }) {
  const [cortar, setCortar] = useState(false), u = r.ultima
  return <>
    {dias >= 2 && <section className="g-aviso" role="alert"><h2>Hace {dias} días que no hay señal</h2><p>Lo más probable es que haya vencido tu clave de Garmin. Se renueva en tres pasos:</p>
      <ol className="pasos-texto"><li>Creá otra clave en Garmin y copiala.</li><li>Abrí tu conector en Google y reemplazá la anterior, entre las comillas de <code>CLAVE_GARMIN</code>.</li><li>Guardá y tocá Ejecutar.</li></ol>
      <div className="fila"><Afuera a={CLAVES}>Crear otra clave</Afuera><Afuera a={GUIONES}>Abrir mi conector</Afuera></div></section>}
    <section><h2>{r.traidas ? plural(r.traidas, 'actividad sumada', 'actividades sumadas') : 'Listo para la próxima'}</h2>
      {u ? <ul className="lista"><li><Icono pose={poseDe(u.deporte, u.pose)} /><span><b>{u.nombre}</b><small>{cuando(u.fecha, new Date().toLocaleDateString('sv'))}, {horas(u.minutos)}</small></span><em>+{fmt(u.xp)}</em></li></ul>
        : <p>No había nada grabado desde que te sumaste. La próxima actividad de más de cinco minutos aparece sola.</p>}
      <p className="nota">Si algo no salió como fue, lo corregís o lo borrás desde <A href="/yo">tu historial</A>. Lo que borrás no vuelve a aparecer.</p>
      <div className="g-cortar"><Boton tipo="texto" onClick={() => setCortar(true)}>Desconectar mi Garmin</Boton></div></section>
    {cortar && <Confirmar titulo="Desconectar tu Garmin" texto="Deja de sumar solo. Lo que ya sumaste queda. Para volver a conectarlo hay que copiar un conector nuevo." si="Desconectar" hacer={async () => { await hacer('desconectar_reloj'); avisar('Garmin desconectado') }} alCerrar={() => setCortar(false)} />}
  </>
}

const Viaja = ({ desde }: { desde?: string }) => <section className="g-viaja"><h2>Qué llega y qué no</h2>
  <div><ul><li><Check /><span><b>Qué deporte hiciste</b> y qué día</span></li><li><Check /><span><b>Cuánto tiempo</b> y a qué velocidad o con cuántos vatios</span></li><li><Check /><span><b>Con qué intensidad:</b> suave, media o fuerte, según tus pulsaciones</span></li></ul>
    <ul><li><X /><span>Ni tu recorrido ni el lugar</span></li><li><X /><span>Ni tus pulsaciones, ni tu sueño, ni tu peso</span></li><li><X /><span>Ni tu usuario ni tu clave de Garmin</span></li></ul></div>
  <p>Cuenta {desde ? <>desde el <b>{fecha(desde, { day: 'numeric', month: 'long', year: 'numeric' })}</b>, el día que te sumaste</> : 'desde el día que te sumaste'}. Lo anterior no entra: en el ranking todos arrancan de cero.</p>
</section>

function Pasos({ esperando }: { esperando: boolean }) {
  const [texto, setTexto] = useState('')
  const preparar = async () => {
    let t = texto
    if (!t) {
      const [{ default: guion }, { codigo }] = await Promise.all([import('../../apps-script/garmin.gs?raw'), rpc<{ codigo: string }>('conectar_reloj')])
      t = armarConector(guion, import.meta.env.VITE_SUPABASE_URL ?? '', import.meta.env.VITE_SUPABASE_CLAVE_PUBLICA ?? '', codigo); setTexto(t); refrescar()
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
    <div className="g-estado" data-va={esperando || undefined} role="status"><Figura pose={esperando ? 'correr' : 'yoga'} /><p><b>{esperando ? 'Esperando la primera señal de tu Garmin' : 'Acá vas a ver cuando se conecte'}</b><small>{esperando ? 'Dejá esta pantalla abierta: cambia sola cuando llega.' : 'Empezá por el paso 1.'}</small></p></div>
    <details className="g-ayuda"><summary>Algo no salió</summary><dl>
      <dt>Dice que falta la clave de Garmin</dt><dd>La línea del paso 4 quedó vacía, o faltó guardar antes de ejecutar.</dd>
      <dt>Dice que Garmin no aceptó la clave</dt><dd>Se copió incompleta o venció. Creá otra, reemplazala y ejecutá de nuevo.</dd>
      <dt>Marca un error de sintaxis</dt><dd>El conector no se pegó entero o quedó algo de lo que había antes. Borrá todo y volvé a los pasos 1 y 2.</dd>
      <dt>Terminó bien, pero falta una actividad</dt><dd>Entran las de más de cinco minutos, desde el día que te sumaste, de deportes que están en {MARCA.nombre}. Si ya la habías cargado a mano, no se repite.</dd>
      <dt>Google no me deja autorizarlo</dt><dd>Pasa con algunas cuentas del trabajo o la escuela. Usá una personal: no hace falta que sea la misma de {MARCA.nombre}.</dd>
    </dl><p>¿Otra cosa? Escribinos a <button className="enlace" onClick={() => copiar(MARCA.contacto)}>{MARCA.contacto}</button> con una captura en la que no se vea tu clave.</p></details>
  </section>
}

const PorArchivo = () => <section><h2>Sin conectar nada</h2><p>También podés traer una actividad con su archivo. Sirve con Garmin y con cualquier reloj que exporte en FIT, TCX o GPX.</p>
  <ol className="pasos-texto"><li>En <a href="https://connect.garmin.com/app/activities" target="_blank" rel="noopener">connect.garmin.com</a> abrí la actividad y, en su menú, elegí exportar el archivo.</li><li>En {MARCA.nombre}, tocá «Traer de tu reloj» y elegí ese archivo. No hace falta descomprimirlo.</li></ol>
  <div><A href="/cargar" className="b b-suave">Ir a cargar</A></div></section>
