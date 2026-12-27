import { Check, Copy, Share2 } from 'lucide-react'
import { useYo } from '../Adentro'
import { Boton, compartir, copiar, Desplegable, Estrellas, plural } from '../comunes'
import { Figura } from '../Figura'
import { MENSAJE, PorWhatsapp, useRecomendar } from '../recomendar'
import { Qr } from './Celebracion'

export default function Recomendar() {
  const yo = useYo(), r = useRecomendar()
  const pasos = [
    { va: r.conto ? 1 : 0, de: 1, titulo: 'Contáselo a alguien', gana: 'Una estrella, la insignia Boca en boca y la ropa celeste' },
    { va: r.trajo, de: 1, titulo: 'Entra la primera persona', gana: 'Otra estrella, la insignia Uno más y el pelo celeste' },
    { va: r.trajo, de: 3, titulo: 'Ya son tres', gana: 'La ropa violeta y negra' },
    { va: r.trajo, de: 5, titulo: 'Cinco personas nuevas', gana: 'La insignia Buena compañía' },
  ]
  return <div className="ancho-app recomendar">
    <header className="recomendar-tapa"><div><h1>Movámonos más. Y con más gente.</h1><p>Mandáselo a un amigo, a tu familia o al grupo de siempre. El mensaje ya está escrito.</p><PorWhatsapp clase="b-grande" /></div><Figura pose="baile" de={yo} sobre="energia" rastro={2} /></header>
    <div className="dos">
      <section><h2>Así llega</h2><div className="globo"><p>{MENSAJE}</p><p><b>{r.url.replace(/^https?:\/\//, '')}</b></p></div>
        <div className="fila"><Boton tipo="suave" hacer={async () => { await copiar(MENSAJE + '\n' + r.url); r.contado() }}><Copy />Copiar</Boton><Boton tipo="suave" hacer={async () => { await compartir(MENSAJE, r.url); r.contado() }}><Share2 />Por otra app</Boton></div>
        <Desplegable id="qr" titulo="Mostrar un código QR" dato="Para quien está al lado"><Qr texto={r.url} /></Desplegable></section>
      {r.doce && <section><div className="titulo"><h2>Lo que ganás</h2><Estrellas n={r.estrellas} /></div>
        <p>{r.trajo ? <><b>{plural(r.trajo, 'persona', 'personas')}</b> {r.trajo === 1 ? 'entró' : 'entraron'} con tu enlace.</> : 'Una estrella por contarlo y otra por cada persona que crea su usuario desde tu enlace, hasta cinco.'}</p>
        <ol className="peldanos">{pasos.map(p => { const si = p.va >= p.de; return <li key={p.titulo} className={si ? 'si' : ''}><span aria-hidden="true">{si ? <Check /> : p.de}</span><div><b>{p.titulo}</b><small>{p.gana}</small></div><em>{si ? 'Listo' : p.de > 1 ? `${p.va} de ${p.de}` : ''}</em></li> })}</ol>
        <p className="nota">Las estrellas, las insignias y la ropa son para vos y tu atleta. No suman calorías ni mueven el ranking.</p></section>}
    </div>
  </div>
}
