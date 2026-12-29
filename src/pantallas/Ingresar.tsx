import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { MODO_PRUEBA, motorDatos, rpc, refrescar, useDatos } from '../datos'
import { encerrada, esApp, esIphone } from '../instalacion'
import { Cuadro, Figura, Icono, Retrato, type Look } from '../Figura'
import { CUERPOS, FIGURAS, PEINADOS, PIELES } from '../ropas'
import { A, enlace } from '../ruta'
import { avisar, Avatar, Boton, copiar, cuando, Elegir, guardado, fallo, Llave, Marca } from '../comunes'
import { MARCA } from '../marca'
import { Pie } from './Pie'

export const COLORES = [['indigo', 'Azul'], ['rosa', 'Rojo'], ['celeste', 'Celeste'], ['oro', 'Amarillo'], ['verde', 'Verde']] as const
const Marco = ({ pose, color, de, children }: { pose: string; color?: string; de?: Look; children: React.ReactNode }) => <div className={de ? 'puerta con-atleta' : 'puerta'}>
  <aside data-c={color}><A href="/"><Marca /></A><Figura pose={pose} rastro={4} de={de} sobre={color ?? 'energia'} /></aside>
  <main>{children}<Pie /></main>
</div>

/** Quién invita y a qué. Se ve antes de crear la cuenta, para que el enlace no parezca un anuncio. */
function Invitacion({ codigo }: { codigo: string }) {
  const { datos: i } = useDatos<any>('invitacion', { p_codigo: codigo })
  if (!i?.invita) return null
  const { alias } = i.invita
  return <div className="te-invita"><Avatar de={i.invita} /><p><b>{alias}</b> {i.clase === 'actividad' ? <>dice que hicieron <b>{i.nombre.toLowerCase()}</b> juntos ({cuando(i.fecha, new Date().toLocaleDateString('sv')).toLowerCase()}). Entrá y sumá lo tuyo.</> : i.clase === 'grupo' ? <>te invita al grupo <b>{i.nombre}</b>. Entrá y ya quedás adentro: se ven entre ustedes el alias, las calorías y lo que cargan.</> : <>te desafía en <b>{i.nombre}</b>. Entrá y sumate con todo lo que te muevas.</>}</p></div>
}
const QueEs = () => <p className="nota">En {MARCA.nombre} cargás lo que te movés, desde una caminata hasta un partido, y sumás calorías con tu gente. Gratis. <A href="/">Conocela en un minuto</A>.</p>

const DE_QUE: Record<string, [string, string]> = {
  plan: ['Te invitaron a un plan.', 'Entrá y lo ves enseguida: qué, cuándo, dónde y quiénes van.'], duelo: ['Desafiaron a tu grupo.', 'Entrá, elegí con qué grupo aceptás y arrancan mañana.'], habito: ['Te proponen un hábito de a dos.', 'Entrá y ves cuál es y quién te invita.'] }
const Invita = ({ a }: { a?: string }) => a && DE_QUE[a] ? <p className="invita-plan"><b>{DE_QUE[a][0]}</b> {DE_QUE[a][1]}</p> : null
export function Ingresar({ codigo: invitacion, a }: { codigo?: string; a?: string }) {
  const [email, setEmail] = useState(''), [pedido, setPedido] = useState(false), [codigo, setCodigo] = useState(''), [espera, setEspera] = useState(0)
  useEffect(() => { if (!espera) return; const t = setTimeout(() => setEspera(espera - 1), 1000); return () => clearTimeout(t) }, [espera])
  if (MODO_PRUEBA) return <Marco pose="caminar">
    <h1>Entrá a probar {MARCA.nombre}</h1>
    <p>Este es el modo prueba: funciona todo, pero lo que cargues queda solo en este dispositivo y las otras personas son de ejemplo.</p>
    {invitacion && <Invitacion codigo={invitacion} />}<Invita a={a} />
    <Boton className="b-grande" hacer={async () => (await motorDatos()).probar!()}>Probar ahora</Boton>
    <QueEs />
  </Marco>
  const pedir = async () => { await (await motorDatos()).pedirCodigo!(email.trim()); setPedido(true); setEspera(60) }
  // En el iPhone, la app fijada abre a Google en otra ventana y a veces no vuelve: ahí el código por mail va primero.
  const mailPrimero = esIphone && esApp()
  // Un Gmail entra directo con Google: no depende de que llegue ningún mail, y es la misma cuenta.
  const gmail = !encerrada && /@(gmail|googlemail)\.com$/i.test(email.trim()), google = async () => (await motorDatos()).google!()
  return <Marco pose="caminar">
    {!pedido ? <>
      <h1>Entrá a {MARCA.nombre}</h1>{invitacion && <Invitacion codigo={invitacion} />}<Invita a={a} /><p>Si es tu primera vez, la cuenta se crea sola.</p>
      {encerrada ? <div className="aviso-navegador"><p>Google no deja entrar desde adentro de otra app. Usá tu mail acá abajo, o abrí este enlace en {esIphone ? 'Safari' : 'Chrome'}.</p><Boton tipo="suave" hacer={() => copiar(enlace(invitacion ? 'i=' + invitacion : 'ir=inicio'))}>Copiar el enlace</Boton></div>
        : !mailPrimero && <Boton className="b-grande" hacer={async () => (await motorDatos()).google!()}>Seguir con Google</Boton>}
      <form className="apilar" onSubmit={e => e.preventDefault()}>
        <label className="campo"><span>{mailPrimero ? 'Tu mail' : 'O con tu mail'}</span><input type="email" autoComplete="email" inputMode="email" required placeholder="nombre@correo.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
        {gmail && <div className="aviso-navegador"><p><b>Es un Gmail:</b> podés entrar directo con Google, sin esperar ningún código.</p><Boton hacer={google}>Entrar con Google</Boton></div>}
        <Boton type="submit" tipo="suave" className="b-grande" falta={!/^\S+@\S+\.\S+$/.test(email.trim()) && 'Escribí tu mail completo, por ejemplo nombre@correo.com.'} hacer={pedir}>Mandame un código</Boton>
      </form>
      <p className="nota">Te llega un código de 6 números, sin contraseña. Es una sola vez: este dispositivo te recuerda.</p>
      {mailPrimero && <Boton tipo="texto" hacer={async () => (await motorDatos()).google!()}>Prefiero entrar con Google</Boton>}
      <QueEs />
    </> : <>
      <h1>Revisá tu mail</h1><p>Mandamos un código a <b>{email.trim()}</b>. El asunto empieza con <b>Tu código para entrar</b>.</p>
      <div className="aviso-navegador"><p><b>¿No está en Recibidos? Buscalo en Spam</b> o correo no deseado: suele caer ahí la primera vez. Marcalo como <b>No es spam</b> y los próximos te llegan bien.</p></div>
      <form className="apilar" onSubmit={e => e.preventDefault()}>
        <label className="campo"><span>Código</span><input className="codigo" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ''))} /></label>
        <Boton type="submit" className="b-grande" falta={codigo.length < 6 && 'Escribí los 6 números del código que te llegó.'} hacer={async () => (await motorDatos()).validarCodigo!(email.trim(), codigo)}>Entrar</Boton>
      </form>
      <div className="fila"><Boton tipo="texto" onClick={() => { setPedido(false); setCodigo('') }}><ArrowLeft />Cambiar mail</Boton><Boton tipo="texto" disabled={espera > 0} hacer={async () => { await pedir(); avisar('Te mandamos otro código') }}>{espera > 0 ? `Mandar otro en ${espera} s` : 'Mandar otro'}</Boton></div>
      <section className="no-llega"><h2>¿No te llegó?</h2><p>Puede tardar un minuto.{gmail && <> Mirá también en la pestaña <b>Promociones</b>.</>} Si pediste más de uno, vale el último.</p>
        {!encerrada && <Boton tipo="suave" hacer={google}>{gmail ? 'Entrar con Google, sin código' : 'Entrar con Google'}</Boton>}</section>
    </>}
  </Marco>
}

export function CrearPerfil() {
  const [alias, setAlias] = useState(''), [color, setColor] = useState('indigo'), [look, setLook] = useState({ cuerpo: 'a', pelo: 1, piel: 3 }), [rk, setRk] = useState(true)
  return <Marco pose="correr" color={color} de={look}>
    <h1>¿Cómo te llamamos?</h1>
    <form className="apilar" onSubmit={e => e.preventDefault()}>
      <label className="campo"><span>Alias</span><input autoFocus autoComplete="nickname" maxLength={20} placeholder="Entre 3 y 20 letras, sin espacios" value={alias} onChange={e => setAlias(e.target.value.replace(/\s/g, ''))} /></label>
      <div className="apilar"><h2>Tu atleta</h2><p>Arranca simple y crece con vos: moviéndote desbloqueás ropa, peinados, accesorios y lugares.</p><ElegirLook look={look} cambiar={c => setLook({ ...look, ...c })} /><ElegirPiel piel={look.piel} setPiel={piel => setLook({ ...look, piel })} /><ElegirColor color={color} setColor={setColor} /></div>
      <Llave valor={rk} cambiar={setRk} ayuda="Se ven tu alias y tus calorías, calculadas como si todos pesaran 70 kg. Lo podés cambiar cuando quieras.">Aparecer en el ranking público</Llave>
      <p className="nota">Tu alias y tu atleta los ve la gente de MOVE, sin tus números, para poder encontrarse. Lo apagás en Ajustes cuando quieras.</p>
      <Boton type="submit" className="b-grande" falta={alias.length < 3 && 'Elegí un alias de 3 letras o más.'} hacer={async () => {
        guardado.poner('se-ven', '1'); await rpc('crear_perfil', { p_alias: alias, p_en_ranking: rk, p_color: color, p_pose: 'correr', p_zona: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Argentina/Buenos_Aires' })
        // La contextura grande llega con la 0009: si esa base todavía no la conoce, queda la más parecida.
        await rpc('actualizar_perfil', { p_cambios: look }).catch(e => look.cuerpo === 'c' ? rpc('actualizar_perfil', { p_cambios: { ...look, cuerpo: 'b' } }) : Promise.reject(e)).catch(fallo)
        // Le cuenta para quien lo recomendó. Una base sin la 0012 no lo conoce: no puede frenar el alta.
        const de = guardado.leer('de'); if (de) { guardado.poner('de', null); await rpc('vengo_de', { p_codigo: de }).catch(() => { /* sin la 0012 */ }) }
        // Lo primero es cargar algo y ver cuánto suma. Quien vino por una invitación va a la invitación.
        if (!/^\/[ip]\//.test(guardado.leer('destino') ?? '')) guardado.poner('destino', '/cargar')
        refrescar()
      }}>Listo, a moverme</Boton>
      <Boton tipo="texto" hacer={async () => (await motorDatos()).salir()}>Entrar con otra cuenta</Boton>
    </form>
  </Marco>
}
export const ElegirColor = ({ color, setColor }: { color: string; setColor: (c: string) => void }) =>
  <Elegir etiqueta="Tu color" clase="colores" valor={color} cambiar={setColor} opciones={COLORES.map(([id, n]) => ({ id: id as string, nombre: <><i className="muestra" data-c={id} /><i className="solo-lector">{n}</i></> }))} />
export const ElegirPose = ({ pose, setPose }: { pose: string; setPose: (p: string) => void }) =>
  <Elegir etiqueta="Tu deporte" clase="figuras" valor={pose} cambiar={setPose} opciones={FIGURAS.map(([p, n]) => ({ id: p as string, nombre: <><Icono pose={p} /><i className="solo-lector">{n}</i></> }))} />
export const ElegirPiel = ({ piel, setPiel }: { piel?: number | null; setPiel: (p: number) => void }) =>
  <Elegir etiqueta="Color de piel" clase="colores" valor={piel ?? 3} cambiar={setPiel} opciones={PIELES.map((c, i) => ({ id: i + 1, nombre: <><i className="muestra" style={{ background: c }} /><i className="solo-lector">Tono {i + 1} de {PIELES.length}</i></> }))} />
export const ElegirCuerpo = ({ look, cambiar, grande = true }: { look: Look; grande?: boolean; cambiar: (c: { cuerpo: string; pelo: number }) => void }) => {
  const pelo = look.cuerpo ? look.pelo ?? 0 : 1
  return <Elegir etiqueta="Contextura" clase="cuerpos" valor={look.cuerpo ?? 'a'} cambiar={c => cambiar({ cuerpo: c, pelo })} opciones={CUERPOS.filter(c => grande || c[0] !== 'c').map(([id, n]) => ({ id: id as string, nombre: <><Cuadro pose="correr" de={{ ...look, cuerpo: id, pelo }} /><i className="solo-lector">{n}</i></> }))} />
}
/** Contextura y peinado, cada opción con la otra ya puesta. */
export function ElegirLook({ look, cambiar }: { look: Look; cambiar: (c: { cuerpo?: string; pelo?: number }) => void }) {
  const cuerpo = look.cuerpo ?? 'a', pelo = look.cuerpo ? look.pelo ?? 0 : 1
  return <>
    <ElegirCuerpo look={look} cambiar={cambiar} />
    <Elegir etiqueta="Peinado" clase="peinados" valor={pelo} cambiar={p => cambiar({ cuerpo, pelo: p })} opciones={PEINADOS.filter(p => p[0] < 6).map(([id, n]) => ({ id: id as number, nombre: <><Retrato pose="correr" de={{ ...look, cuerpo, pelo: id }} /><i>{n}</i></> }))} />
  </>
}
