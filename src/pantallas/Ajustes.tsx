import { useState } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import { hacer, motorDatos, rpc } from '../datos'
import { useYo, type Aviso } from '../Adentro'
import { olvidarPendientes } from '../pendientes'
import { A } from '../ruta'
import { avisar, Avatar, Boton, Elegir, fallo, Hoja, Llave } from '../comunes'
import { AvisoDiario } from './AvisoDiario'
import { MARCA } from '../marca'

const AVISOS: { id: Aviso; nombre: string; ayuda: string }[] = [
  { id: 'mensaje', nombre: 'Te escribieron', ayuda: 'Dice quién, nunca qué. No suena de 22 a 8.' },
  { id: 'muro', nombre: 'Comentaron lo que hiciste', ayuda: 'En el muro de tus grupos. Dice quién, no qué.' },
  { id: 'grupo', nombre: 'Novedades de los grupos que llevás', ayuda: 'Cuando alguien se suma, y cuando otro grupo los desafía o acepta.' },
  { id: 'plan', nombre: 'Alguien se suma a tu plan', ayuda: 'Junto con los mensajes, tres por día como máximo.' },
  { id: 'hora', nombre: 'Tu plan empieza en una hora', ayuda: 'De los que armaste y de los que te sumaste.' },
  { id: 'nuevo', nombre: 'Hay un plan nuevo', ayuda: 'De alguien de tus grupos, o abierto a todos y de algo que ya hiciste. Uno por día como máximo.' },
  { id: 'premio', nombre: 'Desbloqueaste algo', ayuda: 'Ropa, peinados, accesorios y movimientos para tu atleta.' },
  { id: 'dia', nombre: 'La frase del día', ayuda: 'Una frase real de un deportista argentino.' },
]

export default function Ajustes() {
  const yo = useYo(), [alias, setAlias] = useState(yo.alias), [peso, setPeso] = useState(yo.peso_kg ? String(yo.peso_kg).replace('.', ',') : ''), [borrar, setBorrar] = useState(false), [conf, setConf] = useState('')
  const guardar = (c: Record<string, unknown>, ok = 'Guardado') => hacer('actualizar_perfil', { p_cambios: c }).then(() => avisar(ok))
  const cambia = (c: Record<string, unknown>) => { guardar(c).catch(fallo) }
  const kg = peso.trim() ? Number(peso.replace(',', '.')) : null
  return <div className="ancho-app ajustes"><h1>Ajustes</h1>
    <section><h2>Vos</h2><A href="/atleta" className="ir-atleta"><Avatar de={yo} tam={72} /><span><b>Tu atleta</b><small>{yo.cuerpo === undefined ? 'Deporte y color' : (yo.base ?? 0) >= 11 ? 'Cuerpo, pelo, ropa, lugar y lo que vas ganando' : 'Contextura, peinado, ropa y color'}</small></span><ArrowRight /></A>
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>Alias</span><input maxLength={20} value={alias} onChange={e => setAlias(e.target.value.replace(/\s/g, ''))} /></label><Boton type="submit" tipo="suave" falta={alias === yo.alias ? 'Ese ya es tu alias. Escribí uno distinto.' : alias.length < 3 && 'El alias lleva 3 letras o más.'} hacer={() => guardar({ alias })}>Cambiar</Boton></form></section>
    <section><h2>Quién ve qué</h2>
      {yo.visible !== undefined && <Llave valor={yo.visible} cambiar={v => cambia({ visible: v })} ayuda="Cualquiera que use MOVE ve tu alias y tu atleta, sin números, para poder encontrarse.">Aparecer en Gente</Llave>}
      <Llave valor={yo.en_ranking} cambiar={v => cambia({ en_ranking: v })} ayuda="Muestra tu alias, tus días, tus minutos y tus calorías, calculadas como si todos pesaran 70 kg. También sumás en los totales de la comunidad.">Aparecer en el ranking público</Llave>
      {yo.acepta_mensajes !== undefined && <Llave valor={yo.acepta_mensajes} cambiar={v => cambia({ acepta_mensajes: v })} ayuda={(yo.base ?? 0) >= 13 ? 'Quien comparte un grupo o un plan con vos te puede escribir. El resto de la gente de MOVE, solo mandarte una frase de aliento por día.' : 'Solo de quienes comparten un grupo o un plan con vos.'}>Recibir mensajes de aliento</Llave>}
      <p><b>Tus estadísticas las ve</b></p>
      <Elegir etiqueta="Quién ve tus estadísticas" valor={yo.comparte} cambiar={v => cambia({ comparte: v })} opciones={[{ id: 'todos', nombre: 'Cualquiera' }, { id: 'grupos', nombre: 'Mis grupos' }, { id: 'nadie', nombre: 'Solo yo' }]} />
      <p className="nota">Tu mail, tu peso y las calorías calculadas con él no los ve nadie en ningún caso.</p></section>
    <section><h2>Recordatorio por mail</h2><Llave valor={yo.recordatorio} cambiar={v => cambia({ recordatorio: v })} ayuda="Un mail cerca de las 18, solo si ese día no cargaste nada.">Avisarme si me olvido</Llave></section>
    {yo.avisos.clave && (yo.avisa ? <section><h2>Avisos en el celular</h2>
      {yo.avisos.hora === null ? <p>Cuando te escriben, cuando alguien se suma a tu plan, una hora antes de empezar y una frase por día. Después elegís cuáles.</p>
        : AVISOS.filter(a => a.id !== 'muro' || (yo.base ?? 0) >= 13).filter(a => a.id !== 'grupo' || (yo.base ?? 0) >= 16).filter(a => (yo.base ?? 0) >= 11 || (a.id !== 'premio' && a.id !== 'nuevo')).map(a => <Llave key={a.id} valor={yo.avisa!.includes(a.id)} cambiar={v => cambia({ avisa: v ? [...yo.avisa!, a.id] : yo.avisa!.filter(x => x !== a.id) })} ayuda={a.ayuda}>{a.nombre}</Llave>)}
      <AvisoDiario /></section>
      : <section><h2>Aviso diario</h2><p>Cada día, una frase real de un deportista argentino.</p><AvisoDiario /></section>)}
    <section><h2>Peso</h2><p>Es opcional. Sirve para ver en tu perfil las calorías según tu peso, de lo que cargues desde ahora. El ranking no cambia: ahí todos cuentan con 70 kg.</p>
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>Peso en kg</span><input inputMode="decimal" value={peso} onChange={e => setPeso(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="Sin cargar" /></label><Boton type="submit" tipo="suave" falta={Number.isNaN(kg) ? 'Poné tu peso en números, por ejemplo 72,5.' : kg === yo.peso_kg && (kg ? 'Ese peso ya está guardado.' : 'Escribí tu peso en kilos.')} hacer={() => guardar({ peso_kg: kg }, kg ? 'Peso guardado' : 'Peso borrado')}>Guardar</Boton></form></section>
    <section><h2>Tus datos</h2><div className="fila"><Boton tipo="suave" hacer={async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await rpc('exportar_datos'), null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `${MARCA.nombre.toLowerCase()}-${yo.alias}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000) }}><Download />Descargar todo</Boton><Boton tipo="texto" className="peligro" onClick={() => setBorrar(true)}>Eliminar mi cuenta</Boton></div>
      <p className="nota"><A href="/privacidad">Política de privacidad</A> · <A href="/bases">Bases y condiciones</A></p></section>
    {borrar && <Hoja titulo="Eliminar tu cuenta" alCerrar={() => setBorrar(false)}><p>Se borran para siempre tu perfil, tus actividades y tus metas. No se puede deshacer. Si querés guardarlos, descargalos antes.</p>
      <form className="apilar" onSubmit={e => e.preventDefault()}><label className="campo"><span>Escribí tu alias, {yo.alias}, para confirmar</span><input value={conf} onChange={e => setConf(e.target.value)} autoComplete="off" /></label><Boton type="submit" className="b-grande peligro-fuerte" disabled={conf !== yo.alias} hacer={async () => { await rpc('borrar_cuenta', { p_alias: conf }); olvidarPendientes(); await (await motorDatos()).salir(); avisar('Tu cuenta y tus datos fueron eliminados.') }}>Eliminar para siempre</Boton></form></Hoja>}
  </div>
}
