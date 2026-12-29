import { createContext, lazy, Suspense, useContext, useEffect, useState } from 'react'
import { Dumbbell, House, ListChecks, Plus, Salad, Trophy, User, Users, Watch } from 'lucide-react'
import { MODO_PRUEBA, motorDatos, recordar, refrescar, useDatos } from './datos'
import { useComunidad, useNueva } from './comunidad'
import type { Premio } from './premios'
import { useEnvioPendientes } from './pendientes'
import { MiAtleta } from './Figura'
import { A, ir, useRuta } from './ruta'
import { Boton, Esperando, Fallo, guardado, Marca, usarUnidad } from './comunes'
import { Celebracion } from './pantallas/Celebracion'
import { CrearPerfil, Ingresar } from './pantallas/Ingresar'
import Inicio from './pantallas/Inicio'
import Cargar from './pantallas/Cargar'

const Ranking = lazy(() => import('./pantallas/Ranking'))
const Grupos = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Grupos })))
const Gente = lazy(() => import('./pantallas/Gente'))
const ActividadDelGrupo = lazy(() => import('./pantallas/MuroGrupo').then(m => ({ default: m.ActividadDelGrupo })))
const Grupo = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Grupo })))
const Competencia = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Competencia })))
const HabitoEnlace = lazy(() => import('./pantallas/HabitoDeADos').then(m => ({ default: m.HabitoEnlace })))
const DueloEnlace = lazy(() => import('./pantallas/Duelo').then(m => ({ default: m.DueloEnlace })))
const Invitacion = lazy(() => import('./pantallas/Grupos').then(m => ({ default: m.Invitacion })))
const Partido = lazy(() => import('./pantallas/Partido'))
const Metas = lazy(() => import('./pantallas/Metas'))
const Yo = lazy(() => import('./pantallas/Yo').then(m => ({ default: m.Yo })))
const Persona = lazy(() => import('./pantallas/Yo').then(m => ({ default: m.Persona })))
const Ajustes = lazy(() => import('./pantallas/Ajustes'))
const Atleta = lazy(() => import('./pantallas/Atleta'))
const Admin = lazy(() => import('./pantallas/Admin'))
const Niveles = lazy(() => import('./pantallas/Niveles'))
const Planes = lazy(() => import('./pantallas/Planes').then(m => ({ default: m.Planes })))
const PlanNuevo = lazy(() => import('./pantallas/Planes').then(m => ({ default: m.PlanNuevo })))
const PlanUno = lazy(() => import('./pantallas/Planes').then(m => ({ default: m.PlanUno })))
const Mensajes = lazy(() => import('./pantallas/Mensajes').then(m => ({ default: m.Mensajes })))
const ConPersona = lazy(() => import('./pantallas/Mensajes').then(m => ({ default: m.ConPersona })))
const Garmin = lazy(() => import('./pantallas/Garmin'))
const Semana = lazy(() => import('./pantallas/Semana'))
const Mes = lazy(() => import('./pantallas/Mes'))
const Panel = lazy(() => import('./pantallas/Panel').then(m => ({ default: m.Panel })))
const PantallaGrande = lazy(() => import('./pantallas/Tv').then(m => ({ default: m.PantallaGrande })))
const Programa = lazy(() => import('./pantallas/Programa'))
const Entrenar = lazy(() => import('./pantallas/Entrenar'))
const Habitos = lazy(() => import('./pantallas/Habitos'))
const Foco = lazy(() => import('./pantallas/Habitos').then(m => ({ default: m.Foco })))
const Pasos = lazy(() => import('./pantallas/Pasos'))
const Recomendar = lazy(() => import('./pantallas/Recomendar'))
const Muro = lazy(() => import('./pantallas/Muro').then(m => ({ default: m.Muro })))
const Publicacion = lazy(() => import('./pantallas/Muro').then(m => ({ default: m.Publicacion })))

export interface Perfil { id: string; alias: string; color: string; pose: string; xp: number; racha: number; nivel: Nivel; peso_kg: number | null; en_ranking: boolean; comparte: 'todos' | 'grupos' | 'nadie'; recordatorio: boolean; es_admin: boolean; estado: string; avisos: { clave: string | null; hora: number | null; quiero?: number | null }
  /** Desde la actualización 0005. Sin `cuerpo`, la base todavía no la tiene y lo que depende de ella no se muestra; en null, la persona no eligió. */
  cuerpo?: string | null; pelo?: number; ropa?: string; acepta_mensajes?: boolean
  /** Desde la 0006: todo se cuenta en calorías. */
  unidad?: string
  /** Desde la 0007: si su Garmin ya dio señales. */
  reloj?: boolean
  /** Desde la 0008: qué quiere que le avisen en el celular. */
  avisa?: Aviso[]
  /** Desde la 0009: la versión de la base. Sirve para mostrar solo lo que esa base ya sabe hacer. */
  base?: number; creado: string
  /** Desde la 0011: cómo es el atleta en detalle, lo que se desbloqueó y todavía no vio, y si los demás lo encuentran en la gente de MOVE. */
  piel?: number | null; tinte?: string; accesorio?: string; fondo?: string; /** Desde la 0016. */ corte?: string; barba?: string; etapa?: number; visible?: boolean; nuevos?: (Pick<Premio, 'id' | 'tipo' | 'valor' | 'nombre'> & { /** Desde la 0015. */ regla?: Premio['regla'] })[]
  /** Desde la 0012: su código para recomendar MOVE, cuándo lo contó, cuántos entraron con él, y los pasos que anotó hoy. */
  amigo?: string; compartio?: string | null; trajo?: number; pasos?: number | null }
export type Aviso = 'dia' | 'mensaje' | 'plan' | 'hora' | 'premio' | 'nuevo' | 'muro' | 'grupo'
export interface Nivel { orden: number; nombre: string; lema: string; desde: number; hasta: number | null; siguiente: string | null; paso: number }
/** Lo que se ve en el menú de la computadora; en el celular está en el inicio y en Yo. */
const ANCHOS = ['/habitos', '/entrenar', '/alimentacion', '/garmin']
const Ctx = createContext<Perfil>(null!)
export const useYo = () => useContext(Ctx)

export default function Adentro() {
  const [id, setId] = useState<string | null | undefined>(), [error, setError] = useState(''), { camino } = useRuta()
  useEffect(() => {
    motorDatos().then(async m => { const es = (x: string | null) => { recordar(x); setId(x) }; m.alCambiar(es); es(await m.sesion()) }).catch(e => setError(e.message))
  }, [])
  if (error) return <main className="solo"><Fallo error={error} recargar={() => location.reload()} /></main>
  if (id === undefined) return <Esperando />
  if (id) guardado.poner('codigo', null) // ya entró: el código pedido no hace falta
  if (!id) { guardado.poner('dentro', null); return <Afuera camino={camino} /> }
  return <ConSesion key={id} />
}
/** Quien llega por un enlace vuelve a ese enlace después de ingresar. */
function Afuera({ camino }: { camino: string }) {
  // Una invitación no se pierde aunque la persona pasee por otras pantallas antes de entrar.
  const invitado = [camino, guardado.leer('destino') ?? ''].find(c => /^\/([ip]|plan|duelo|habito)\/./.test(c)), [, clase, codigo] = invitado?.split('/') ?? []
  useEffect(() => { if (camino !== '/ingresar') guardado.poner('destino', invitado ?? camino) }, [camino])
  return <Ingresar codigo={clase?.length === 1 ? codigo : undefined} a={clase} />
}
function ConSesion() {
  const { datos: yo, error, recargar } = useDatos<Perfil | null>('yo'), { camino } = useRuta()
  const listo = !!yo
  useEffect(() => {
    if (!listo) return
    guardado.poner('dentro', '1')
    // Pide al navegador que no borre lo guardado si falta espacio: ahí está la sesión.
    navigator.storage?.persist?.().catch(() => { /* sin permiso queda como siempre */ })
    const d = guardado.leer('destino'); guardado.poner('destino', null)
    if (d && d !== '/ingresar') ir(d.startsWith('/i/') ? d + '?sumar=1' : d, true); else if (camino === '/ingresar') ir('/inicio', true)
  }, [listo])
  // Si la conexión falló al abrir, se reintenta solo cuando vuelve.
  useEffect(() => { if (!error || yo) return; addEventListener('online', recargar); return () => removeEventListener('online', recargar) }, [error, yo])
  if (error && !yo) return <main className="solo"><Fallo error={error} recargar={recargar}>{!MODO_PRUEBA && <Boton tipo="texto" hacer={async () => (await motorDatos()).salir()}>Entrar de nuevo</Boton>}</Fallo></main>
  if (yo === undefined) return <Esperando texto={MODO_PRUEBA ? 'Preparando tu espacio de prueba…' : undefined} />
  if (!yo) return <CrearPerfil />
  usarUnidad(yo.unidad)
  return <Ctx.Provider value={yo}><MiAtleta.Provider value={yo}><Marco camino={camino} /></MiAtleta.Provider></Ctx.Provider>
}
function Marco({ camino }: { camino: string }) {
  const [, s, x, y] = camino.split('/'), nueva = useNueva(), yo = useYo(), sinLeer = useComunidad()?.sin_leer ?? 0, juntos = nueva ? 'planes' : 'grupos'
  const NAV = [['/inicio', 'Inicio', House], ['/ranking', 'Ranking', Trophy], ['/cargar', 'Cargar', Plus], ['/' + juntos, nueva ? 'Juntos' : 'Grupos', Users], ['/habitos', 'Hábitos', ListChecks], ['/entrenar', 'Entrenar', Dumbbell], ['/alimentacion', 'Comer bien', Salad], ['/garmin', yo.reloj ? 'Tu reloj' : 'Vincular reloj', Watch], ['/yo', 'Yo', User]] as const
  useEnvioPendientes()
  // Al volver a la app se actualiza todo: pudo pasar algo mientras estaba en segundo plano.
  useEffect(() => { const v = () => { if (document.visibilityState === 'visible') refrescar() }; document.addEventListener('visibilitychange', v); addEventListener('online', v); return () => { document.removeEventListener('visibilitychange', v); removeEventListener('online', v) } }, [])
  const activa = { gente: juntos, grupos: juntos, grupo: juntos, competencia: juntos, duelo: juntos, habito: 'habitos', i: juntos, plan: juntos, mensajes: juntos, p: 'cargar', persona: 'ranking', metas: 'yo', ajustes: 'yo', admin: 'yo', atleta: 'yo', niveles: 'yo', semana: 'inicio', mes: 'yo', programa: 'inicio', panel: juntos, pasos: 'yo', recomendar: 'yo' }[s] ?? s
  const pantalla = s === 'cargar' ? <Cargar /> : s === 'ranking' ? <Ranking /> : s === 'gente' ? <Gente /> : s === 'grupos' ? <Grupos /> : s === 'grupo' ? y ? <ActividadDelGrupo grupo={x} id={y} key={y} /> : <Grupo id={x} key={x} /> : s === 'competencia' ? <Competencia id={x} key={x} /> : s === 'duelo' ? <DueloEnlace codigo={x} key={x} /> : s === 'habito' ? <HabitoEnlace codigo={x} key={x} />
    : s === 'i' ? <Invitacion codigo={x} /> : s === 'p' ? <Partido codigo={x} /> : s === 'metas' ? <Metas /> : s === 'mes' ? <Mes mes={x} key={x} /> : s === 'yo' ? <Yo /> : s === 'persona' ? <Persona id={x} key={x} /> : s === 'ajustes' ? <Ajustes /> : s === 'atleta' ? <Atleta /> : s === 'niveles' ? <Niveles /> : s === 'garmin' ? <Garmin /> : s === 'semana' ? <Semana /> : s === 'panel' ? <Panel id={x} key={x} /> : s === 'programa' ? <Programa /> : s === 'entrenar' ? <Entrenar id={x} key={x} /> : s === 'habitos' ? <Habitos /> : s === 'pasos' ? <Pasos /> : s === 'recomendar' ? <Recomendar /> : s === 'alimentacion' ? x ? <Publicacion id={x} key={x} /> : <Muro /> : s === 'planes' ? <Planes /> : s === 'plan' ? x === 'nuevo' ? <PlanNuevo /> : <PlanUno id={x} key={x} /> : s === 'mensajes' ? x ? <ConPersona id={x} key={x} /> : <Mensajes /> : s === 'admin' ? <Admin /> : <Inicio />
  if (s === 'habitos' && x === 'foco') return <Suspense fallback={<Esperando />}><Foco id={y} key={y} /></Suspense>
  if (s === 'tv') return <Suspense fallback={<Esperando />}><PantallaGrande id={x} key={x} /></Suspense>
  return <div className="marco">
    <nav className="nav" aria-label="Principal">
      <A href="/inicio" className="nav-marca"><Marca /></A>
      {NAV.filter(([h]) => h !== '/habitos' || (yo.base ?? 0) >= 15).map(([h, n, I]) => <A key={h} href={h} className={h === '/cargar' ? 'nav-cargar' : ANCHOS.includes(h) ? 'nav-ancho' : ''} aria-current={'/' + activa === h ? 'page' : undefined}><span><I />{h === '/planes' && sinLeer > 0 && <i className="cuenta">{sinLeer}<span className="solo-lector"> mensajes sin leer</span></i>}</span><b>{n}</b></A>)}
      {MODO_PRUEBA && <p className="nav-prueba">Modo prueba. Se guarda solo en este dispositivo y las otras personas son de ejemplo.</p>}
    </nav>
    <main className="pagina" key={s}>
      {MODO_PRUEBA && s === 'inicio' && <p className="prueba">Modo prueba: se guarda solo en este dispositivo y las otras personas son de ejemplo.</p>}
      <Suspense fallback={<Esperando />}>{pantalla}</Suspense>
    </main>
    <Celebracion />
  </div>
}
