import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { MODO_PRUEBA, motorDatos, rpc, refrescar } from '../datos'
import { Figura, Icono } from '../Figura'
import { A } from '../ruta'
import { avisar, Boton, Elegir, Llave, Marca } from '../comunes'
import { MARCA } from '../marca'
import { Pie } from './Pie'

export const COLORES = [['indigo', 'Índigo'], ['rosa', 'Rosa'], ['celeste', 'Celeste'], ['oro', 'Oro'], ['verde', 'Verde']] as const
export const FIGURAS = ['correr', 'caminar', 'patada', 'raqueta', 'bici', 'nadar', 'baile', 'yoga', 'fuerza', 'salto', 'boxeo', 'trepar', 'patinar', 'golf', 'remo']

const Marco = ({ pose, color = 'indigo', children }: { pose: string; color?: string; children: React.ReactNode }) => <div className="puerta">
  <aside data-c={color}><A href="/"><Marca /></A><i className="plano-a" /><Figura pose={pose} /></aside>
  <main>{children}<Pie /></main>
</div>

export function Ingresar() {
  const [email, setEmail] = useState(''), [pedido, setPedido] = useState(false), [codigo, setCodigo] = useState('')
  if (MODO_PRUEBA) return <Marco pose="caminar">
    <h1>Entrá a probar {MARCA.nombre}</h1>
    <p>Este es el modo prueba: funciona todo, pero lo que cargues queda solo en este dispositivo y las otras personas son de ejemplo.</p>
    <Boton className="b-grande" hacer={async () => (await motorDatos()).probar!()}>Probar ahora</Boton>
  </Marco>
  const pedir = async () => { await (await motorDatos()).pedirCodigo!(email.trim()); setPedido(true) }
  return <Marco pose="caminar">
    {!pedido ? <>
      <h1>Entrá a {MARCA.nombre}</h1><p>Si es tu primera vez, la cuenta se crea sola.</p>
      <Boton className="b-grande" hacer={async () => (await motorDatos()).google!()}>Seguir con Google</Boton>
      <form className="apilar" onSubmit={e => e.preventDefault()}>
        <label className="campo"><span>O con tu mail</span><input type="email" autoComplete="email" inputMode="email" required placeholder="nombre@correo.com" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <Boton type="submit" tipo="suave" className="b-grande" disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} hacer={pedir}>Mandame un código</Boton>
      </form>
      <p className="nota">Te llega un código de 6 números. No hay contraseña para acordarse.</p>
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
    <Elegir etiqueta="Tu figura" clase="figuras" valor={pose} cambiar={setPose} opciones={FIGURAS.map(p => ({ id: p, nombre: <><Icono pose={p} /><i className="solo-lector">{p}</i></> }))} />
    <Elegir etiqueta="Tu color" clase="colores" valor={color} cambiar={setColor} opciones={COLORES.map(([id, n]) => ({ id, nombre: <><i className="muestra" data-c={id} /><i className="solo-lector">{n}</i></> }))} />
  </>
}
