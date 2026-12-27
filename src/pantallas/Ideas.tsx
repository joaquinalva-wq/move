import { useState } from 'react'
import { Copy, Mail } from 'lucide-react'
import { A } from '../ruta'
import { avisar, Boton, copiar, Elegir, guardado, Marca } from '../comunes'
import { Figura } from '../Figura'
import { MARCA } from '../marca'
import { Pie } from './Pie'

const TIPOS = [{ id: 'idea', nombre: 'Una idea', asunto: 'Una idea para MOVE', pista: 'Estaría bueno que se pudiera…' }, { id: 'falla', nombre: 'Algo no anda', asunto: 'Algo no anda en MOVE', pista: 'Qué tocaste, qué esperabas y qué pasó. Contanos también qué celular usás.' }, { id: 'otra', nombre: 'Otra cosa', asunto: 'Mensaje para MOVE', pista: 'Lo que quieras contarnos.' }]

/** Por qué es gratis, y el buzón: el mensaje sale del mail de la persona hacia la casilla de MOVE. La app no lo guarda. */
export default function Ideas() {
  const [tipo, setTipo] = useState('idea'), [texto, setTexto] = useState(guardado.leer('idea') ?? ''), [abierto, setAbierto] = useState(false)
  const t = TIPOS.find(x => x.id === tipo)!, dentro = !!guardado.leer('dentro'), vacio = !texto.trim()
  const escribir = (v: string) => { setTexto(v); setAbierto(false); guardado.poner('idea', v || null) }
  const falta = () => { avisar('Escribí primero tu mensaje'); document.getElementById('idea')?.focus() }
  return <div className="lectura">
    <header className="lectura-tapa"><div className="ancho"><A href="/" aria-label="Ir a la portada"><Marca /></A><A href={dentro ? '/inicio' : '/ingresar'} className="b b-suave">{dentro ? 'Mi inicio' : 'Entrar'}</A></div></header>
    <main>
      <section className="gratis-tapa"><div className="ancho"><h1>Es gratis. Para todo el mundo.</h1><p>{MARCA.nombre} existe para que nos movamos más y para que nadie tenga que hacerlo sin compañía. La idea no es ganar plata.</p></div><Figura pose="baile" ropa="blanca" /></section>
      <div className="ancho gratis-cuerpo">
        <ul className="gratis-lista">
          <li><b>No se paga nada</b><p>Ni para entrar, ni para armar un grupo, ni para ver una rutina. No hay versión paga ni compras adentro.</p></li>
          <li><b>Todo se gana moviéndose</b><p>La ropa, los peinados y los escenarios del atleta se desbloquean con actividad. No se venden.</p></li>
          <li><b>Sin publicidad</b><p>No mostramos anuncios y no vendemos tus datos. Las marcas del muro de alimentación las recomiendan las personas: nadie paga por aparecer. <A href="/privacidad">Qué guardamos y quién lo ve</A>.</p></li>
        </ul>
        <section className="buzon"><h2>¿Se te ocurre algo?</h2><p>{MARCA.nombre} se arma con lo que cuenta la gente que la usa. Si tenés una idea para sumar, o algo no te anduvo, mandala.</p>
          <Elegir etiqueta="Qué nos querés contar" valor={tipo} opciones={TIPOS} cambiar={v => { setTipo(v); setAbierto(false) }} />
          <label className="campo"><span>Tu mensaje</span><textarea id="idea" rows={6} maxLength={1500} value={texto} placeholder={t.pista} onChange={e => escribir(e.target.value)} /></label>
          <div className="fila">
            {vacio ? <Boton tipo="xp" onClick={falta}><Mail />Mandar por mail</Boton>
              : <a className="b b-xp" href={`mailto:${MARCA.contacto}?subject=${encodeURIComponent(t.asunto)}&body=${encodeURIComponent(texto.trim())}`} onClick={() => setAbierto(true)}><Mail />Mandar por mail</a>}
            <Boton tipo="suave" hacer={() => copiar(vacio ? MARCA.contacto : `Para: ${MARCA.contacto}\n${t.asunto}\n\n${texto.trim()}`)}><Copy />{vacio ? 'Copiar la casilla' : 'Copiar el mensaje'}</Boton>
          </div>
          <p className="nota" role="status">{abierto ? <>Se abre tu correo con todo escrito: solo falta que toques Enviar. Si no se abrió, copiá el mensaje y mandalo a <b>{MARCA.contacto}</b>.</> : <>Sale desde tu correo a <b>{MARCA.contacto}</b>.</>}</p>
        </section>
      </div>
    </main><Pie />
  </div>
}
