import { useState } from 'react'
import { useDatos } from '../datos'
import { A } from '../ruta'
import { Avatar, Elegir, Esperando, Fallo, fmt, plural, Vacio } from '../comunes'
import { Figura, Icono } from '../Figura'
import { useYo } from '../Adentro'

export interface Fila { id: string; alias: string; color: string; pose: string; valor: number; puesto: number; nivel: string; soy_yo: boolean }
export const UNIDAD = { xp: 'XP', minutos: 'min', dias: 'días', kcal: 'kcal' } as const
type M = keyof typeof UNIDAD
export default function Ranking() {
  const yo = useYo()
  return <div className="ancho-app"><h1>Ranking</h1><Tabla grupo={null} />{!yo.en_ranking && <p className="nota">Vos te ves, pero nadie más te ve: elegiste no aparecer. <A href="/ajustes">Cambiarlo</A></p>}</div>
}
export function Tabla({ grupo }: { grupo: string | null }) {
  const [p, setP] = useState('semana'), [m, setM] = useState<M>('xp')
  const { datos: d, error, recargar } = useDatos<{ filas: Fila[]; yo: { puesto: number; valor: number } | null; total: number }>('ranking', { p_grupo: grupo, p_periodo: p, p_metrica: m })
  const con = d?.filas.filter(f => f.valor > 0) ?? [], podio = con.slice(0, 3), max = podio[0]?.valor || 1, mia = d?.filas.find(f => f.soy_yo), arriba = mia && mia.valor > 0 ? [...con].reverse().find(f => f.puesto < mia.puesto) : undefined
  return <div className="tabla">
    <div className="filtros"><Elegir etiqueta="Período" valor={p} cambiar={setP} opciones={[{ id: 'semana', nombre: 'Semana' }, { id: 'mes', nombre: 'Mes' }, { id: 'anio', nombre: 'Año' }, { id: 'siempre', nombre: 'Siempre' }]} />
      <Elegir etiqueta="Ordenar por" clase="chicos" valor={m} cambiar={setM} opciones={[{ id: 'xp', nombre: 'XP' }, { id: 'dias', nombre: 'Días' }, { id: 'minutos', nombre: 'Minutos' }, { id: 'kcal', nombre: 'Calorías' }]} /></div>
    {m === 'kcal' && <p className="nota">Para que nadie quede en ventaja por su peso, acá se calcula como si todos pesaran 70 kg.</p>}
    {!d ? error ? <Fallo error={error} recargar={recargar} /> : <Esperando texto="Contando puntos…" /> : !con.length ? <Vacio pose="salto" titulo="Está todo por jugarse"><p>Nadie sumó todavía en este período. El primer puesto está libre.</p><A className="b" href="/cargar">Cargar actividad</A></Vacio> : <>
      <div className="podio-real cols" data-m={m}>{[1, 0, 2].map(i => podio[i] && <A key={podio[i].id} href={podio[i].soy_yo ? '/yo' : '/persona/' + podio[i].id} className={'col p' + i} style={{ '--h': 0.35 + 0.65 * (podio[i].valor / max) } as any} data-c={podio[i].color}>
        {i ? <Icono pose={podio[i].pose} /> : <Figura pose={podio[i].pose} />}<span><b>{podio[i].puesto}</b>{podio[i].alias}<em>{fmt(podio[i].valor)}</em></span></A>)}</div>
      {mia && <p className="mi-puesto">{mia.valor === 0 ? 'Todavía no sumaste en este período. Con una caminata ya entrás.' : arriba ? <>Vas <b>{mia.puesto}º</b>. A {fmt(arriba.valor - mia.valor)} {UNIDAD[m]} de {arriba.alias}.</> : <>Vas <b>primero</b>. {plural(d.total, 'persona participa', 'personas participan')}.</>}</p>}
      <ol className="lista puestos">{d.filas.filter(f => f.valor > 0 ? f.puesto > 3 || con.indexOf(f) > 2 || f.soy_yo : f.soy_yo).map(f => <li key={f.id} className={f.soy_yo ? 'yo' : ''}><A href={f.soy_yo ? '/yo' : '/persona/' + f.id}><b className="puesto">{f.valor ? f.puesto : ''}</b><Avatar color={f.color} pose={f.pose} /><span><b>{f.alias}{f.soy_yo && ' (vos)'}</b><small>{f.nivel}</small></span><em>{fmt(f.valor)} <small>{UNIDAD[m]}</small></em></A></li>)}</ol>
    </>}
  </div>
}
