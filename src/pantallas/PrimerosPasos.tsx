import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Boton, guardado, Hoja } from '../comunes'
import { esCelular, useInstalacion } from '../instalacion'
import { usePermiso } from '../avisos'
import { useYo } from '../Adentro'
import { ir } from '../ruta'
import { AvisoDiario } from './AvisoDiario'
import { Instalar } from './Instalar'

/** Qué conviene hacer al empezar. De a un paso: el que sigue según lo que la persona ya hizo. Cada uno se puede saltear. */
export function PrimerosPasos({ cargo, metas, grupos }: { cargo: boolean; metas: number; grupos: number }) {
  // 'no' es de cuando se cerraban todos juntos; ahora se saltean de a uno.
  const [saltados, setSaltados] = useState<string[]>(() => String(guardado.leer('pasos') ?? '').split(',').filter(Boolean)), [abierta, setAbierta] = useState<'instalar' | 'avisos' | null>(null)
  const yo = useYo(), instalada = useInstalacion() === 'fijada', { permiso, revisar } = usePermiso(yo.avisos)
  if (saltados[0] === 'no' || permiso === 'mirando') return null
  const pasos = [
    { id: 'cargar', hecho: cargo, nombre: 'Cargar algo que hiciste', ayuda: 'Una caminata de diez minutos ya suma.', hacer: () => ir('/cargar') },
    ...(esCelular ? [{ id: 'fijar', hecho: instalada, nombre: 'Fijar MOVE en el inicio', ayuda: 'Se abre con un toque, como cualquier app.', hacer: () => setAbierta('instalar') }] : []),
    { id: 'atleta', hecho: yo.cuerpo !== null, nombre: 'Armar tu atleta', ayuda: 'Contextura, peinado y ropa: que se parezca a vos.', hacer: () => ir('/atleta') },
    ...(yo.avisos.clave && permiso !== 'no-hay' ? [{ id: 'aviso', hecho: yo.avisos.hora !== null, nombre: 'Activar el aviso diario', ayuda: 'Cada día, una frase de un deportista argentino.', hacer: () => setAbierta('avisos') }] : []),
    { id: 'meta', hecho: metas > 0, nombre: 'Ponerte una meta', ayuda: 'Fácil al principio: tres días por semana alcanza.', hacer: () => ir('/metas') },
    { id: 'grupo', hecho: grupos > 0, nombre: 'Sumar a alguien', ayuda: 'Armá un grupo y mandá el enlace por WhatsApp.', hacer: () => ir('/grupos') },
  ]
  const listos = pasos.filter(p => p.hecho).length, sigue = pasos.find(p => !p.hecho && !saltados.includes(p.id))
  if (!sigue) return null
  const saltar = () => { const l = [...saltados, sigue.id]; guardado.poner('pasos', l.join(',')); setSaltados(l) }
  return <section className="primeros" aria-label="Para empezar bien">
    <div className="primeros-barra" role="img" aria-label={`${listos} de ${pasos.length} pasos hechos`}>{pasos.map((p, i) => <i key={p.id} className={i < listos ? 'si' : ''} />)}</div>
    <div key={sigue.id} className="primeros-paso"><h2>{sigue.nombre}</h2><p>{sigue.ayuda}</p></div>
    <div className="primeros-pie"><Boton onClick={sigue.hacer}>Vamos<ArrowRight /></Boton>{sigue.id !== 'cargar' && <Boton tipo="texto" onClick={saltar}>Ahora no</Boton>}</div>
    {abierta === 'instalar' && <Instalar alCerrar={() => setAbierta(null)} />}
    {abierta === 'avisos' && <Hoja titulo="Un empujón por día" alCerrar={() => setAbierta(null)}><p>Cada día, una frase real de un deportista argentino, para que te den ganas. Nada de publicidad.</p><AvisoDiario alListo={() => { revisar(); setAbierta(null) }} /></Hoja>}
  </section>
}
