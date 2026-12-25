import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { MODO_PRUEBA, motorDatos, rpc, refrescar, useDatos } from '../datos'
import { encerrada, esIphone } from '../instalacion'
import { Figura, Icono, ropaSobre } from '../Figura'
import { A, enlace } from '../ruta'
import { avisar, Avatar, Boton, copiar, cuando, Elegir, Llave, Marca } from '../comunes'
import { MARCA } from '../marca'
import { Pie } from './Pie'

export const COLORES = [['indigo', 'Azul'], ['rosa', 'Rojo'], ['celeste', 'Celeste'], ['oro', 'Amarillo'], ['verde', 'Verde']] as const
export const FIGURAS = [['correr', 'Correr'], ['caminar', 'Caminar'], ['patada', 'Fútbol'], ['raqueta', 'Raqueta'], ['bici', 'Bici'], ['nadar', 'Nadar'], ['baile', 'Bailar'], ['yoga', 'Yoga'], ['fuerza', 'Fuerza'], ['salto', 'Saltar'], ['boxeo', 'Boxeo'], ['trepar', 'Subir'], ['patinar', 'Patinar'], ['golf', 'Golf'], ['remo', 'Remo']] as const

const Marco = ({ pose, color, children }: { pose: string; color?: string; children: React.ReactNode }) => <div className="puerta">
  <aside data-c={color}><A href="/"><Marca /></A><Figura pose={pose} rastro={4} ropa={ropaSobre(color)} /></aside>
  <main>{children}<Pie /></main>
</div>

/** Quién invita y a qué. Se ve antes de crear la cuenta, para que el enlace no parezca un anuncio. */
function Invitacion({ codigo }: { codigo: string }) {
  const { datos: i } = useDatos<any>('invitacion', { p_codigo: codigo })
  if (!i?.invita) return null
  const { alias, color, pose } = i.invita
  return <div className="te-invita"><Avatar color={color} pose={pose} /><p><b>{alias}</b> {i.clase === 'actividad' ? <>dice que hicieron <b>{i.nombre.toLowerCase()}</b> juntos ({cuando(i.fecha, new Date().toLocaleDateString('sv')).toLowerCase()}). Entrá, confirmalo y suman doble.</> : i.clase === 'grupo' ? <>te invita al grupo <b>{i.nombre}</b>. Entrá y ya quedás adentro: se ven entre ustedes el alias, los puntos y lo que cargan.</> : <>te desafía en <b>{i.nombre}</b>. Entrá y sumate con todo lo que te muevas.</>}</p></div>
}
const QueEs = () => <p className="nota">En {MARCA.nombre} cargás lo que te movés, desde una caminata hasta un partido, y sumás puntos con tu gente. Gratis. <A href="/">Conocela en un minuto</A>.</p>

export function Ingresar({ codigo: invitacion }: { codigo?: string }) {
  const [email, setEmail] = useState(''), [pedido, setPedido] = useState(false), [codigo, setCodigo] = useState('')
  if (MODO_PRUEBA) return <Marco pose="caminar">
    <h1>Entrá a probar {MARCA.nombre}</h1>
    <p>Este es el modo prueba: funciona todo, pero lo que cargues queda solo en este dispositivo y las otras personas son de ejemplo.</p>
    {invitacion && <Invitacion codigo={invitacion} />}
    <Boton className="b-grande" hacer={async () => (await motorDatos()).probar!()}>Probar ahora</Boton>
    <QueEs />
  </Marco>
  const pedir = async () => { await (await motorDatos()).pedirCodigo!(email.trim()); setPedido(true) }
  return <Marco pose="caminar">
    {!pedido ? <>
      <h1>Entrá a {MARCA.nombre}</h1>{invitacion && <Invitacion codigo={invitacion} />}<p>Si es tu primera vez, la cuenta se crea sola.</p>
      {encerrada ? <div className="aviso-navegador"><p>Google no deja entrar desde adentro de otra app. Usá tu mail acá abajo, o abrí este enlace en {esIphone ? 'Safari' : 'Chrome'}.</p><Boton tipo="suave" hacer={() => copiar(enlace(invitacion ? 'i=' + invitacion : 'ir=inicio'))}>Copiar el enlace</Boton></div>
        : <Boton className="b-grande" hacer={async () => (await motorDatos()).google!()}>Seguir con Google</Boton>}
      <form className="apilar" onSubmit={e => e.preventDefault()}>
        <label className="campo"><span>O con tu mail</span><input type="email" autoComplete="email" inputMode="email" required placeholder="nombre@correo.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <Boton type="submit" tipo="suave" className="b-grande" disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} hacer={pedir}>Mandame un código</Boton>
      </form>
      <p className="nota">Te llega un código de 6 números. No hay contraseña para acordarse.</p>
      <QueEs />
    </> : <>
      <h1>Revisá tu mail</h1><p>Mandamos un código a <b>{email.trim()}</b>. Si no aparece en un minuto, mirá en correo no deseado.</p>
      <form className="apilar" onSubmit={e => e.preventDefault()}>
        <label className="campo"><span>Código</span><input className="codigo" autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={codigo} onChange={e => setCodigo(e.target.value.replace(/\D/g, ''))} /></label>
        <Boton type="submit" className="b-grande" disabled={codigo.length < 6} hacer={async () => (await motorDatos()).validarCodigo!(email.trim(), codigo)}>Entrar</Boton>
      </form>
      <div className="fila"><Boton tipo="texto" onClick={() => { setPedido(false); setCodigo('') }}><ArrowLeft />Cambiar mail</Boton><Boton tipo="texto" hacer={async () => { await pedir(); avisar('Te mandamos otro código') }}>Mandar otro</Boton></div>
    </>}
  </Marco>
}

export function CrearPerfil() {
  const [alias, setAlias] = useState(''), [color, setColor] = useState('indigo'), [pose, setPose] = useState('correr'), [rk, setRk] = useState(true)
  return <Marco pose={pose} color={color}>
    <h1>¿Cómo te llamamos?</h1>
    <form className="apilar" onSubmit={e => e.preventDefault()}>
      <label className="campo"><span>Alias</span><input autoFocus autoComplete="nickname" maxLength={20} placeholder="Entre 3 y 20 letras, sin espacios" value={alias} onChange={e => setAlias(e.target.value.replace(/\s/g, ''))} /></label>
      <ElegirFigura {...{ color, setColor, pose, setPose }} />
      <Llave valor={rk} cambiar={setRk} ayuda="Solo se ven tu alias y tus puntos. Lo podés cambiar cuando quieras.">Aparecer en el ranking público</Llave>
      <Boton type="submit" className="b-grande" disabled={alias.length < 3} hacer={async () => {
        await rpc('crear_perfil', { p_alias: alias, p_en_ranking: rk, p_color: color, p_pose: pose, p_zona: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Argentina/Buenos_Aires' })
        refrescar()
      }}>Listo, a moverme</Boton>
      <Boton tipo="texto" hacer={async () => (await motorDatos()).salir()}>Entrar con otra cuenta</Boton>
    </form>
  </Marco>
}
export function ElegirFigura({ color, setColor, pose, setPose }: { color: string; setColor: (c: string) => void; pose: string; setPose: (p: string) => void }) {
  return <>
    <Elegir etiqueta="Tu figura" clase="figuras" valor={pose} cambiar={setPose} opciones={FIGURAS.map(([p, n]) => ({ id: p as string, nombre: <><Icono pose={p} /><i className="solo-lector">{n}</i></> }))} />
    <Elegir etiqueta="Tu color" clase="colores" valor={color} cambiar={setColor} opciones={COLORES.map(([id, n]) => ({ id, nombre: <><i className="muestra" data-c={id} /><i className="solo-lector">{n}</i></> }))} />
  </>
}
