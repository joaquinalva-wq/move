import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, Megaphone, Search } from 'lucide-react'
import { rpc, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { cuandoPlan, type Ficha } from '../comunidad'
import { Boton, Esperando, Fallo, fallo, plural, Vacio } from '../comunes'
import { Retrato } from '../Figura'
import { Fondo } from '../premios'
import { A } from '../ruta'
import { Juntos } from './Juntos'

interface Uno extends Ficha { soy_yo: boolean; grupo: boolean; /** Desde la 0013. */ alentar?: boolean; nivel: string | null; hace: string[]; plan: { id: string; nombre: string; fecha: string; hora: string } | null }
interface Hoja { total: number; personas: Uno[] }

/** Todas las personas de MOVE con su atleta. Sin números: es para encontrarse, no para compararse. */
export default function Gente() {
  const [escrito, setEscrito] = useState(''), [busca, setBusca] = useState(''), [mas, setMas] = useState<Uno[]>([]), { datos: d, error, recargar } = useDatos<Hoja>('gente', { p_busca: busca, p_desde: 0 }), hoy = new Date().toLocaleDateString('sv')
  useEffect(() => { const t = setTimeout(() => { setBusca(escrito.trim()); setMas([]) }, 300); return () => clearTimeout(t) }, [escrito])
  const l = [...d?.personas ?? [], ...mas], solo = !busca && d?.total === 1
  return <div className="ancho-app gente"><Juntos en="gente" />
    <div className="titulo"><h1>Gente</h1>{d && !busca && d.total > 1 && <p>{plural(d.total, 'persona', 'personas')} en MOVE</p>}</div>
    <label className="buscar"><Search /><span className="solo-lector">Buscar por alias</span><input type="search" value={escrito} onChange={e => setEscrito(e.target.value)} placeholder="Buscar por alias" autoComplete="off" maxLength={20} /></label>
    {!d ? error ? <Fallo error={error} recargar={recargar} /> : <Esperando /> : <>
      {!l.length && <p>No encontramos a nadie con ese alias. Puede que use otro, o que haya elegido no aparecer acá.</p>}
      <ul className="gente-l">{l.map(p => <Persona key={p.id} p={p} hoy={hoy} />)}</ul>
      {l.length < d.total && <Boton tipo="suave" hacer={() => rpc<Hoja>('gente', { p_busca: busca, p_desde: l.length }).then(x => setMas(m => [...m, ...x.personas]), fallo)}>Ver más</Boton>}
      {solo && <Vacio pose="caminar" titulo="Por ahora estás vos"><p>Pasale MOVE a alguien con quien te muevas.</p><A className="b" href="/grupos">Armar un grupo<ArrowRight /></A></Vacio>}
      {!solo && !busca && <p className="nota">Acá se ven el alias y el atleta de cada persona, sin sus números. Si preferís no aparecer, cambialo en <A href="/ajustes">Ajustes</A>.</p>}
    </>}
  </div>
}
function Persona({ p, hoy }: { p: Uno; hoy: string }) {
  const { id } = useYo(), hace = p.hace.map((x, i) => i ? x.toLowerCase() : x).join(' y ')
  return <li><A href={p.id === id ? '/yo' : '/persona/' + p.id} className="gente-uno"><span className="gente-cara" data-c={p.color}><Fondo cual={p.fondo ?? undefined} /><Retrato pose={p.pose} de={p} />{(p.soy_yo || p.grupo) && <em>{p.soy_yo ? 'Vos' : 'De tus grupos'}</em>}</span>
    <b>{p.alias}</b><small>{hace || (p.nivel ? 'Nivel ' + p.nivel : 'Recién empieza')}</small></A>
    {p.plan && <A href={'/plan/' + p.plan.id} className="gente-plan"><CalendarDays /><span><b>{p.plan.nombre}</b>{cuandoPlan(p.plan, hoy)}</span></A>}
    {p.alentar && <A href={'/mensajes/' + p.id} className="b b-suave gente-alentar" aria-label={`Mandarle aliento a ${p.alias}`}><Megaphone />Alentar</A>}</li>
}
