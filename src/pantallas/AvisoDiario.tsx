import { useState } from 'react'
import { rpc, refrescar } from '../datos'
import { avisar, Boton, Elegir } from '../comunes'
import { activarAvisos, apagarAvisos, HORARIOS, usePermiso } from '../avisos'
import { useYo } from '../Adentro'
import { Instalar } from './Instalar'

/** Prender, cambiar de horario o apagar el aviso diario de este dispositivo. */
export function AvisoDiario({ alListo }: { alListo?: () => void }) {
  const { avisos } = useYo(), { permiso, revisar } = usePermiso(), [hora, setHora] = useState(avisos.hora ?? 9), [guia, setGuia] = useState(false)
  if (!avisos.clave || permiso === 'mirando') return null
  if (permiso === 'fijar') return <><p>En iPhone, los avisos llegan cuando la app está fijada en el inicio. Fijala, abrila desde ahí y activalos.</p><Boton tipo="suave" onClick={() => setGuia(true)}>Ver cómo fijarla</Boton>{guia && <Instalar alCerrar={() => setGuia(false)} />}</>
  if (permiso === 'no-hay') return <p>Este navegador no permite avisos. Probá con Chrome, Edge, Firefox o Safari.</p>
  if (permiso === 'bloqueado') return <p>Los avisos están bloqueados para esta página. Se cambia en los permisos del sitio, desde el navegador.</p>
  const prender = async (h: number) => { await activarAvisos(rpc, avisos.clave!, h); refrescar(); await revisar() }
  return <>
    <Elegir etiqueta="¿Cuándo te viene bien?" valor={hora} opciones={HORARIOS} cambiar={async h => {
      setHora(h)
      if (permiso === 'activo') { await prender(h); avisar('Horario cambiado') }
    }} />
    {permiso === 'activo' ? <Boton tipo="texto" hacer={async () => { await apagarAvisos(rpc); await revisar(); avisar('Ya no te vamos a avisar en este dispositivo') }}>Apagar en este dispositivo</Boton>
      : <Boton hacer={async () => { await prender(hora); avisar('Listo. Te mandamos el de hoy como prueba'); alListo?.() }}>Activar aviso diario</Boton>}
  </>
}
