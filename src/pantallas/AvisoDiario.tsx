import { useState } from 'react'
import { rpc, refrescar } from '../datos'
import { avisar, Boton, fallo } from '../comunes'
import { activarAvisos, apagarAvisos, cambiarHora, horarios, ProblemaAviso, usePermiso } from '../avisos'
import { esApp, esCelular, esIphone, useInstalacion } from '../instalacion'
import { useYo } from '../Adentro'
import { Instalar } from './Instalar'

/** Prender los avisos en este dispositivo, cambiar el horario de la frase del día o apagarlos. */
export function AvisoDiario({ alListo, corto }: { alListo?: () => void; /** Solo el botón, sin elegir la hora de la frase del día. */ corto?: boolean }) {
  const { avisos, avisa, base } = useYo(), { permiso, revisar } = usePermiso(avisos), [hora, setHora] = useState(avisos.hora ?? avisos.quiero ?? 9), [guia, setGuia] = useState(false), [problema, setProblema] = useState<Error | null>(null)
  const fijada = useInstalacion() === 'fijada'
  if (!avisos.clave || permiso === 'mirando') return null
  if (permiso === 'fijar') return <>
    {fijada ? <><p>Estás en el navegador, y el iPhone solo entrega avisos a la app del inicio.</p>
        <ol className="lista-pasos"><li>Salí de acá y tocá el <b>ícono violeta de MOVE</b>.</li><li>Ingresá con la misma cuenta. Es una sola vez.</li><li>Volvé a este paso y activalo.</li></ol>
        <p className="nota">Si el ícono te abre el navegador con la barra de direcciones, borralo y fijalo de nuevo con «Abrir como app web» prendido.</p></>
      : <p>En iPhone, los avisos llegan cuando la app está fijada en el inicio. Fijala, abrila desde ahí y activalos.</p>}
    <Boton tipo="suave" onClick={() => setGuia(true)}>Ver cómo fijarla</Boton>{guia && <Instalar deNuevo alCerrar={() => setGuia(false)} />}</>
  if (permiso === 'no-hay') return <p>Este navegador no permite avisos. Probá con Chrome, Edge, Firefox o Safari.</p>
  if (permiso === 'bloqueado') return <>
    <p><b>Los avisos de MOVE están bloqueados en este dispositivo.</b> La app no puede volver a pedir el permiso: se cambia así.</p>
    <ol className="lista-pasos">{esIphone ? <><li>Abrí <b>Ajustes</b> del iPhone y entrá a <b>Notificaciones</b>.</li><li>Buscá <b>MOVE</b> y prendé <b>Permitir notificaciones</b>.</li></>
      : esCelular && esApp() ? <><li>Mantené apretado el <b>ícono de MOVE</b> y tocá <b>Información de la app</b>.</li><li>Entrá a <b>Notificaciones</b> y prendelas.</li></>
      : <><li>Tocá el <b>ícono a la izquierda de la dirección</b>, arriba de todo.</li><li>Entrá a <b>Permisos</b> y poné <b>Notificaciones</b> en Permitir.</li>{esCelular && <li>Si no figura, revisá en los ajustes del celular que el navegador tenga las notificaciones prendidas.</li>}</>}
      <li>Volvé a MOVE.</li></ol>
    <Boton tipo="suave" hacer={async () => { if (await revisar() === 'bloqueado') avisar('Todavía figuran bloqueados', { mal: true }) }}>Ya lo cambié</Boton></>
  const prender = async (h: number) => {
    setProblema(null)
    try { const si = await activarAvisos(rpc, avisos.clave!, h); if (si) refrescar(); await revisar(); return si } catch (e) { setProblema(e as Error); return false }
  }
  const elegir = async (h: number) => {
    const antes = hora; setHora(h)
    if (permiso !== 'activo' && (base ?? 0) < 11) return // se guarda al activar
    try { await cambiarHora(rpc, h, base); refrescar(); avisar(permiso === 'activo' ? `Listo. La frase del día te llega desde las ${h}. Si la de hoy ya te llegó, rige desde mañana.` : `Guardado: a las ${h}. Falta activar los avisos en este dispositivo.`) } catch (e) { setHora(antes); fallo(e) }
  }
  return <>
    {!corto && avisa?.includes('dia') !== false && <label className="campo hora-aviso"><span>¿A qué hora querés la frase del día?</span><select value={hora} onChange={e => elegir(Number(e.target.value))}>{horarios(base).map(h => <option key={h} value={h}>{h}:00</option>)}</select><small>Te llega entre esa hora y las dos siguientes.</small></label>}
    {problema && <div className="problema" role="alert"><p>{problema.message}</p>{problema instanceof ProblemaAviso && problema.detalle && <small>Detalle técnico: {problema.detalle}</small>}</div>}
    {permiso === 'activo' ? <Boton tipo="texto" hacer={async () => { await apagarAvisos(rpc); refrescar(); await revisar(); avisar('Ya no te vamos a avisar en este dispositivo') }}>Apagar en este dispositivo</Boton>
      : <Boton hacer={async () => { if (await prender(hora)) { avisar('Listo. Te mandamos la frase de hoy como prueba'); alListo?.() } }}>{problema ? 'Probar de nuevo' : avisa ? 'Activar avisos' : 'Activar aviso diario'}</Boton>}
  </>
}
