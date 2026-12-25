import { createContext, lazy, Suspense, useContext, useEffect, useState } from 'react'
import { House, Plus, Trophy, User, Users } from 'lucide-react'
import { MODO_PRUEBA, motorDatos, olvidar, useDatos } from './datos'
import { A, ir, useRuta } from './ruta'
import { Esperando, Fallo, guardado, Marca } from './comunes'
import { InstalarAlEmpezar } from './pantallas/Instalar'
import { Celebracion } from './pantallas/Celebracion'
import { CrearPerfil, Ingresar } from './pantallas/Ingresar'
import Inicio from './pantallas/Inicio'
import Cargar from './pantallas/Cargar'

const Ranking = lazy(() => import('./pantallas/Ranking'))
const Grupos = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Grupos })))
const Grupo = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Grupo })))
const Competencia = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Competencia })))
const Invitacion = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Invitacion })))
const Partido = lazy(() => import('./pantallas/Partido'))
const Metas = lazy(() => import('./pantallas/Metas'))
const Yo = lazy(() => import('./pantallas/Yo').then(m => ({ default: m.Yo })))
const Persona = lazy(() => import('./pantallas/Yo').then(m => ({ default: m.Persona })))
const Ajustes = lazy(() => import('./pantallas/Ajustes'))
const Admin = lazy(() => import('./pantallas/Admin'))

export interface Perfil { id: string; alias: string; color: string; pose: string; xp: number; racha: number; nivel: Nivel; peso_kg: number | null; en_ranking: boolean; comparte: 'todos' | 'grupos' | 'nadie'; recordatorio: boolean; es_admin: boolean; estado: string; avisos: { clave: string | null; hora: number | null } }
export interface Nivel { orden: number; nombre: string; lema: string; desde: number; hasta: number | null; siguiente: string | null; paso: number }
const Ctx = createContext<Perfil>(null!)
export const useYo = () => useContext(Ctx)

export default function Adentro() {
  const [id, setId] = useState<string | null | undefined>(), [error, setError] = useState(''), { camino } = useRuta()
  useEffect(() => {
    motorDatos().then(async m => { m.alCambiar(x => { olvidar(); setId(x) }); setId(await m.sesion()) }).catch(e => setError(e.message))
  }, [])
  if (error) return <main className="solo"><Fallo error={error} recargar={() => location.reload()} /></main>
  if (id === undefined) return <Esperando />
  if (!id) { guardado.poner('dentro', null); return <Afuera camino={camino} /> }
  return <ConSesion key={id} />
}
/** Quien llega por un enlace vuelve a ese enlace después de ingresar. */
function Afuera({ camino }: { camino: string }) {
  // Una invitación no se pierde aunque la persona pasee por otras pantallas antes de entrar.
  const invitado = [camino, guardado.leer('destino') ?? ''].find(c => /^\/[ip]\/./.test(c))
  useEffect(() => { if (camino !== '/ingresar') guardado.poner('destino', invitado ?? camino) }, [camino])
  return <Ingresar codigo={invitado?.split('/')[2]} />
}
function ConSesion() {
  const { datos: yo, error, recargar } = useDatos<Perfil | null>('yo'), { camino } = useRuta()
  const listo = !!yo
  useEffect(() => {
    if (!listo) return
    guardado.poner('dentro', '1')
    const d = guardado.leer('destino'); guardado.poner('destino', null)
    if (d && d !== '/ingresar') ir(d.startsWith('/i/') ? d + '?sumar=1' : d, true); else if (camino === '/ingresar') ir('/inicio', true)
  }, [listo])
  if (error && !yo) return <main className="solo"><Fallo error={error} recargar={recargar} /></main>
  if (yo === undefined) return <Esperando texto={MODO_PRUEBA ? 'Preparando tu espacio de prueba…' : undefined} />
  if (!yo) return <CrearPerfil />
  return <Ctx.Provider value={yo}><Marco camino={camino} /></Ctx.Provider>
}
const NAV = [['/inicio', 'Inicio', House], ['/ranking', 'Ranking', Trophy], ['/cargar', 'Cargar', Plus], ['/grupos', 'Grupos', Users], ['/yo', 'Yo', User]] as const
function Marco({ camino }: { camino: string }) {
  const [, s, x] = camino.split('/')
  const activa = { grupo: 'grupos', competencia: 'grupos', i: 'grupos', p: 'cargar', persona: 'ranking', metas: 'yo', ajustes: 'yo', admin: 'yo' }[s] ?? s
  const pantalla = s === 'cargar' ? <Cargar /> : s === 'ranking' ? <Ranking /> : s === 'grupos' ? <Grupos /> : s === 'grupo' ? <Grupo id={x} key={x} /> : s === 'competencia' ? <Competencia id={x} key={x} />
    : s === 'i' ? <Invitacion codigo={x} /> : s === 'p' ? <Partido codigo={x} /> : s === 'metas' ? <Metas /> : s === 'yo' ? <Yo /> : s === 'persona' ? <Persona id={x} key={x} /> : s === 'ajustes' ? <Ajustes /> : s === 'admin' ? <Admin /> : <Inicio />
  return <div className="marco">
    <nav className="nav" aria-label="Principal">
      <A href="/inicio" className="nav-marca"><Marca /></A>
      {NAV.map(([h, n, I]) => <A key={h} href={h} className={h === '/cargar' ? 'nav-cargar' : ''} aria-current={'/' + activa === h ? 'page' : undefined}><span><I /></span><b>{n}</b></A>)}
      {MODO_PRUEBA && <p className="nav-prueba">Modo prueba. Se guarda solo en este dispositivo y las otras personas son de ejemplo.</p>}
    </nav>
    <main className="pagina" key={s}>
      {MODO_PRUEBA && s === 'inicio' && <p className="prueba">Modo prueba: se guarda solo en este dispositivo y las otras personas son de ejemplo.</p>}
      <Suspense fallback={<Esperando />}>{pantalla}</Suspense>
    </main>
    <Celebracion />
    <InstalarAlEmpezar />
  </div>
}
