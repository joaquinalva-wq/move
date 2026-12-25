import { useState } from 'react'
import { ArrowRight, Download } from 'lucide-react'
import { hacer, motorDatos, rpc } from '../datos'
import { useYo } from '../Adentro'
import { A } from '../ruta'
import { avisar, Avatar, Boton, Elegir, fallo, Hoja, Llave } from '../comunes'
import { useComunidad } from '../comunidad'
import { AvisoDiario } from './AvisoDiario'
import { MARCA } from '../marca'

export default function Ajustes() {
  const yo = useYo(), [alias, setAlias] = useState(yo.alias), [peso, setPeso] = useState(yo.peso_kg ? String(yo.peso_kg).replace('.', ',') : ''), [borrar, setBorrar] = useState(false), [conf, setConf] = useState('')
  const ultima = useComunidad()?.reloj_ultima
  const guardar = (c: Record<string, unknown>, ok = 'Guardado') => hacer('actualizar_perfil', { p_cambios: c }).then(() => avisar(ok))
  const cambia = (c: Record<string, unknown>) => { guardar(c).catch(fallo) }
  const kg = peso.trim() ? Number(peso.replace(',', '.')) : null
  return <div className="ancho-app ajustes"><h1>Ajustes</h1>
    <section><h2>Vos</h2><A href="/atleta" className="ir-atleta"><Avatar de={yo} tam={72} /><span><b>Tu atleta</b><small>{yo.cuerpo === undefined ? 'Deporte y color' : 'Contextura, peinado, ropa y color'}</small></span><ArrowRight /></A>
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>Alias</span><input maxLength={20} value={alias} onChange={e => setAlias(e.target.value.replace(/\s/g, ''))} /></label><Boton type="submit" tipo="suave" disabled={alias === yo.alias || alias.length < 3} hacer={() => guardar({ alias })}>Cambiar</Boton></form></section>
    <section><h2>Quién ve qué</h2>
      <Llave valor={yo.en_ranking} cambiar={v => cambia({ en_ranking: v })} ayuda="Muestra tu alias y tus calorías, calculadas como si todos pesaran 70 kg.">Aparecer en el ranking público</Llave>
      {yo.acepta_mensajes !== undefined && <Llave valor={yo.acepta_mensajes} cambiar={v => cambia({ acepta_mensajes: v })} ayuda="Solo de quienes comparten un grupo o un plan con vos.">Recibir mensajes de aliento</Llave>}
      <p><b>Tus estadísticas las ve</b></p>
      <Elegir etiqueta="Quién ve tus estadísticas" valor={yo.comparte} cambiar={v => cambia({ comparte: v })} opciones={[{ id: 'todos', nombre: 'Cualquiera' }, { id: 'grupos', nombre: 'Mis grupos' }, { id: 'nadie', nombre: 'Solo yo' }]} />
      <p className="nota">Tu mail, tu peso y las calorías calculadas con él no los ve nadie en ningún caso.</p></section>
    <section><h2>Recordatorio por mail</h2><Llave valor={yo.recordatorio} cambiar={v => cambia({ recordatorio: v })} ayuda="Un mail cerca de las 18, solo si ese día no cargaste nada.">Avisarme si me olvido</Llave></section>
    {yo.avisos.clave && <section><h2>Aviso diario</h2><p>Cada día, una frase real de un deportista argentino.</p><AvisoDiario /></section>}
    <section><h2>Tu reloj</h2>
      {ultima ? <p><b>Garmin conectado.</b> Lo último llegó el {new Date(ultima).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}. Lo que grabás en el reloj se suma solo, en el transcurso de la hora.</p> : <>
        <p>Traé lo que grabaste sin escribirlo. Sirve cualquier reloj que exporte la actividad en FIT, TCX o GPX.</p>
        <ol className="pasos-texto"><li>En <a href="https://connect.garmin.com/app/activities" target="_blank" rel="noopener">connect.garmin.com</a> abrí la actividad.</li><li>En el menú de la actividad, elegí exportar el archivo.</li><li>En MOVE, tocá «Traer de tu reloj» y elegí ese archivo. No hace falta descomprimirlo.</li></ol>
        <A href="/cargar" className="b b-suave">Ir a cargar</A></>}
      {yo.es_admin && !ultima && <p className="nota">Administrás MOVE: podés dejar tu Garmin conectado para que se sume solo. <a href={MARCA.repo + '/blob/main/docs/PUESTA_EN_MARCHA.md#k-tu-garmin-automático'} target="_blank" rel="noopener">Ver los pasos</a>.</p>}</section>
    <section><h2>Peso</h2><p>Es opcional. Sirve para ver en tu perfil las calorías según tu peso, de lo que cargues desde ahora. El ranking no cambia: ahí todos cuentan con 70 kg.</p>
      <form className="unirse" onSubmit={e => e.preventDefault()}><label className="campo"><span>Peso en kg</span><input inputMode="decimal" value={peso} onChange={e => setPeso(e.target.value.replace(/[^\d.,]/g, ''))} placeholder="Sin cargar" /></label><Boton type="submit" tipo="suave" disabled={kg === yo.peso_kg || Number.isNaN(kg)} hacer={() => guardar({ peso_kg: kg }, kg ? 'Peso guardado' : 'Peso borrado')}>Guardar</Boton></form></section>
    <section><h2>Tus datos</h2><div className="fila"><Boton tipo="suave" hacer={async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await rpc('exportar_datos'), null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `${MARCA.nombre.toLowerCase()}-${yo.alias}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000) }}><Download />Descargar todo</Boton><Boton tipo="texto" className="peligro" onClick={() => setBorrar(true)}>Eliminar mi cuenta</Boton></div>
      <p className="nota"><A href="/privacidad">Política de privacidad</A> · <A href="/bases">Bases y condiciones</A></p></section>
    {borrar && <Hoja titulo="Eliminar tu cuenta" alCerrar={() => setBorrar(false)}><p>Se borran para siempre tu perfil, tus actividades y tus metas. No se puede deshacer. Si querés guardarlos, descargalos antes.</p>
      <form className="apilar" onSubmit={e => e.preventDefault()}><label className="campo"><span>Escribí tu alias, {yo.alias}, para confirmar</span><input value={conf} onChange={e => setConf(e.target.value)} autoComplete="off" /></label><Boton type="submit" className="b-grande peligro-fuerte" disabled={conf !== yo.alias} hacer={async () => { await rpc('borrar_cuenta', { p_alias: conf }); await (await motorDatos()).salir(); avisar('Tu cuenta y tus datos fueron eliminados.') }}>Eliminar para siempre</Boton></form></Hoja>}
  </div>
}
