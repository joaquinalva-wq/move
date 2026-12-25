import { useState } from 'react'
import { Download } from 'lucide-react'
import { hacer, motorDatos, rpc } from '../datos'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { avisar, Boton, Elegir, fallo, Hoja, Llave } from '../comunes'
import { AvisoDiario } from './AvisoDiario'
import { MARCA } from '../marca'
import { ElegirFigura } from './Ingresar'

export default function Ajustes() {
  const yo = useYo(), [alias, setAlias] = useState(yo.alias), [peso, setPeso] = useState(yo.peso_kg ? String(yo.peso_kg).replace('.', ',') : ''), [borrar, setBorrar] = useState(false), [conf, setConf] = useState('')
  const guardar = (c: Record<string, unknown>, ok = 'Guardado') => hacer('actualizar_perfil', { p_cambios: c }).then(() => avisar(ok))
  const cambia = (c: Record<string, unknown>) => { guardar(c).catch(fallo) }
  const kg = peso.trim() ? Number(peso.replace(',', '.')) : null
  return <div className="ancho-app ajustes"><h1>Ajustes</h1>
    <section><h2>Tu figura</h2><ElegirFigura color={yo.color} setColor={c => cambia({ color: c })} pose={yo.pose} setPose={p => cambia({ pose: p })} />
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>Alias</span><input maxLength={20} value={alias} onChange={e => setAlias(e.target.value.replace(/\s/g, ''))} /></label><Boton type="submit" tipo="suave" disabled={alias === yo.alias || alias.length < 3} hacer={() => guardar({ alias })}>Cambiar</Boton></form></section>
    <section><h2>Quién ve qué</h2>
      <Llave valor={yo.en_ranking} cambiar={v => cambia({ en_ranking: v })} ayuda="Muestra tu alias y tus puntos.">Aparecer en el ranking público</Llave>
      <p><b>Tus estadísticas las ve</b></p>
      <Elegir etiqueta="Quién ve tus estadísticas" valor={yo.comparte} cambiar={v => cambia({ comparte: v })} opciones={[{ id: 'todos', nombre: 'Cualquiera' }, { id: 'grupos', nombre: 'Mis grupos' }, { id: 'nadie', nombre: 'Solo yo' }]} />
      <p className="nota">Tu mail, tu peso y tus calorías no los ve nadie en ningún caso.</p></section>
    <section><h2>Recordatorio por mail</h2><Llave valor={yo.recordatorio} cambiar={v => cambia({ recordatorio: v })} ayuda="Un mail cerca de las 18, solo si ese día no cargaste nada.">Avisarme si me olvido</Llave></section>
    {yo.avisos.clave && <section><h2>Aviso diario</h2><p>Una historia corta de un deportista argentino, distinta cada día.</p><AvisoDiario /></section>}
    <section><h2>Peso</h2><p>Es opcional y mejora la estimación de calorías de lo que cargues desde ahora. Sin peso usamos 70 kg.</p>
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>Peso en kg</span><input inputMode="decimal" value={peso} onChange={e => setPeso(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="Sin cargar" /></label><Boton type="submit" tipo="suave" disabled={kg === yo.peso_kg || Number.isNaN(kg)} hacer={() => guardar({ peso_kg: kg }, kg ? 'Peso guardado' : 'Peso borrado')}>Guardar</Boton></form></section>
    <section><h2>Tus datos</h2><div className="fila"><Boton tipo="suave" hacer={async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await rpc('exportar_datos'), null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `${MARCA.nombre.toLowerCase()}-${yo.alias}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000) }}><Download />Descargar todo</Boton><Boton tipo="texto" className="peligro" onClick={() => setBorrar(true)}>Eliminar mi cuenta</Boton></div>
      <p className="nota"><A href="/privacidad">Política de privacidad</A> · <A href="/bases">Bases y condiciones</A></p></section>
    {borrar && <Hoja titulo="Eliminar tu cuenta" alCerrar={() => setBorrar(false)}><p>Se borran para siempre tu perfil, tus actividades, tu XP y tus metas. No se puede deshacer. Si querés guardarlos, descargalos antes.</p>
      <form className="apilar" onSubmit={e => e.preventDefault()}><label className="campo"><span>Escribí tu alias, {yo.alias}, para confirmar</span><input value={conf} onChange={e => setConf(e.target.value)} autoComplete="off" /></label><Boton type="submit" className="b-grande peligro-fuerte" disabled={conf !== yo.alias} hacer={async () => { await rpc('borrar_cuenta', { p_alias: conf }); await (await motorDatos()).salir(); avisar('Tu cuenta y tus datos fueron eliminados.') }}>Eliminar para siempre</Boton></form></Hoja>}
  </div>
}
