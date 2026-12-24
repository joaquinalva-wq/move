import { useState } from 'react'
import { hacer, useDatos } from '../datos'
import { useYo } from '../Adentro'
import { avisar, Avatar, Boton, Esperando, Fallo, fecha, fmt, Hoja, horas, Llave, fallo, Elegir } from '../comunes'

const REGLA = [['por_minuto', 'XP por minuto'], ['tope_minutos', 'Minutos que cuentan por actividad'], ['tope_diario', 'Máximo de XP base por día'], ['dia_activo', 'XP extra por día en movimiento']] as const
const ACCION: Record<string, string> = { suspender: 'Suspendió a', activar: 'Reactivó a', alias: 'Cambió el alias de', borrar: 'Eliminó a', deporte: 'Editó el deporte', reglas: 'Cambió las reglas de XP' }
export default function Admin() {
  const yo = useYo(), [q, setQ] = useState(''), [ver, setVer] = useState<'personas' | 'deportes' | 'reglas' | 'registro'>('personas'), [sel, setSel] = useState<any>(null), [alias, setAlias] = useState(''), [conf, setConf] = useState(''), [val, setVal] = useState<Record<string, string>>({})
  const { datos: d, error, recargar } = useDatos<any>('admin_panel', { p_buscar: q })
  const accion = async (a: string, v: string | null, ok: string) => { await hacer('admin_persona', { p_id: sel.id, p_accion: a, p_valor: v }); setSel(null); avisar(ok) }
  if (!d && error) return <Fallo error={error} recargar={recargar} />
  return <div className="ancho-app admin"><h1>Administración</h1>
    {d && <p className="frase"><b>{fmt(d.personas)}</b> personas, <b>{fmt(d.activas7)}</b> activas en los últimos 7 días. Cargaron <b>{fmt(d.actividades)}</b> actividades, <b>{horas(d.minutos)}</b> en total. Hay <b>{fmt(d.grupos)}</b> {d.grupos === 1 ? 'grupo' : 'grupos'}.</p>}
    <Elegir etiqueta="Sección" valor={ver} cambiar={setVer} opciones={[{ id: 'personas', nombre: 'Personas' }, { id: 'deportes', nombre: 'Deportes' }, { id: 'reglas', nombre: 'Reglas de XP' }, { id: 'registro', nombre: 'Registro' }]} />
    {ver === 'personas' && <><label className="campo"><span>Buscar por alias o mail</span><input type="search" value={q} onChange={e => setQ(e.target.value)} /></label>
      {!d ? <Esperando /> : <ul className="lista">{d.lista.map((p: any) => <li key={p.id} className={p.estado === 'activo' ? '' : 'suspendida'}><Avatar color={p.color} pose={p.pose} /><span><b>{p.alias}{p.es_admin && ' (admin)'}</b><small>{p.email ?? 'sin mail'}</small><small>{p.estado === 'activo' ? p.ultima ? 'Última actividad: ' + fecha(p.ultima) : 'Sin actividad' : 'Suspendida'}</small></span><em>{fmt(p.xp)}</em><Boton tipo="suave" onClick={() => { setSel(p); setAlias(p.alias); setConf('') }}>Editar</Boton></li>)}</ul>}
      {d && !d.lista.length && <p>Nadie coincide con esa búsqueda.</p>}</>}
    {ver === 'deportes' && d && <div className="apilar">{d.deportes.map((x: any) => <Llave key={x.id} valor={x.activo} cambiar={v => { hacer('admin_deporte', { p_id: x.id, p_nombre: x.nombre, p_activo: v }).then(() => avisar(v ? 'Visible para todos' : 'Ya no se ofrece. Lo cargado queda igual.'), fallo) }}>{x.nombre}</Llave>)}</div>}
    {ver === 'reglas' && d && <form className="apilar" onSubmit={e => e.preventDefault()}><p>Los cambios valen para lo que se cargue desde ahora. Lo ya ganado no se toca. Versión actual: {d.reglas.version}.</p>
      {REGLA.map(([k, n]) => <label className="campo" key={k}><span>{n}</span><input inputMode="numeric" value={val[k] ?? d.reglas.valores[k]} onChange={e => setVal({ ...val, [k]: e.target.value.replace(/\D/g, '') })} /></label>)}
      <Boton type="submit" disabled={!Object.keys(val).length} hacer={async () => { await hacer('admin_reglas', { p_valores: Object.fromEntries(Object.entries(val).map(([k, v]) => [k, +v])) }); setVal({}); avisar('Reglas nuevas en marcha') }}>Guardar reglas</Boton></form>}
    {ver === 'registro' && d && (d.auditoria.length ? <ul className="lista">{d.auditoria.map((a: any, i: number) => <li key={i}><span><b>{ACCION[a.accion] ?? a.accion} {a.detalle?.alias ?? a.detalle?.nombre ?? ''}</b><small>{new Date(a.creada).toLocaleString('es-AR')}</small></span></li>)}</ul> : <p>Todavía no hubo cambios de administración.</p>)}
    {sel && <Hoja titulo={sel.alias} alCerrar={() => setSel(null)}><form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>Alias</span><input value={alias} maxLength={20} onChange={e => setAlias(e.target.value)} /></label><Boton type="submit" disabled={alias === sel.alias} hacer={() => accion('alias', alias, 'Alias cambiado')}>Cambiar</Boton></form>
      {sel.id !== yo.id && <><Boton tipo="suave" hacer={() => sel.estado === 'activo' ? accion('suspender', null, `${sel.alias} quedó suspendida`) : accion('activar', null, `${sel.alias} puede volver a entrar`)}>{sel.estado === 'activo' ? 'Suspender' : 'Reactivar'}</Boton>
        <form className="apilar" onSubmit={e => e.preventDefault()}><label className="campo"><span>Para eliminar con todos sus datos, escribí {sel.alias}</span><input value={conf} onChange={e => setConf(e.target.value)} autoComplete="off" /></label><Boton type="submit" className="peligro-fuerte" disabled={conf !== sel.alias} hacer={() => accion('borrar', null, 'Persona eliminada')}>Eliminar</Boton></form></>}</Hoja>}
  </div>
}
