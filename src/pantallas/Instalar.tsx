import { useState, type ReactNode } from 'react'
import { EllipsisVertical, MonitorDown, Share, SquarePlus } from 'lucide-react'
import { avisar, Boton, copiar, guardado, Hoja } from '../comunes'
import { encerrada, esCelular, esIphone, instalar, marcarFijada, useInstalacion } from '../instalacion'
import { BASE, enlace } from '../ruta'

/** Pasos para dejar la app en la pantalla de inicio, según el teléfono de cada uno. */
export function Instalar({ alCerrar, primera, deNuevo }: { alCerrar: () => void; primera?: boolean; deNuevo?: boolean }) {
  const real = useInstalacion(), estado = deNuevo && real === 'fijada' ? 'a-mano' : real
  const paso = (icono: ReactNode, texto: ReactNode) => <li><span>{icono}</span><p>{texto}</p></li>
  return <Hoja titulo={estado === 'fijada' ? 'Ya la tenés en el inicio' : 'Dejá MOVE a un toque'} clase="instalar" alCerrar={alCerrar}>
    <div className="telefono" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><img src={BASE + '/icono-192.png'} alt="" width="52" height="52" /><i /><i /><i /><i /></div>
    {estado === 'fijada' ? <><p>Buscá el ícono naranja con la M. Desde ahí se abre a pantalla completa.</p><Boton className="b-grande" onClick={alCerrar}>Listo</Boton></>
      : encerrada ? <><p>Estás viendo MOVE adentro de otra app, y desde acá no se puede fijar ni entrar con Google. Abrila en {esIphone ? 'Safari' : 'Chrome'}: tocá los tres puntos y elegí «Abrir en el navegador», o copiá el enlace.</p>
        <Boton className="b-grande" hacer={() => copiar(enlace('ir=inicio'))}>Copiar el enlace</Boton></>
      : <><p>Queda como una app más, con su ícono y a pantalla completa. No ocupa lugar ni pasa por la tienda.</p>
        {estado === 'ofrece' ? <Boton className="b-grande" hacer={async () => { if (await instalar()) { avisar('Listo: buscá el ícono de MOVE en tu inicio'); alCerrar() } }}>{esCelular ? 'Fijar en el inicio' : 'Instalar en esta compu'}</Boton>
          : <ol className="pasos">{esIphone ? <>
              {paso(<Share />, <>Tocá <b>Compartir</b>, abajo o arriba de todo. Si no lo ves, está dentro de los tres puntos.</>)}
              {paso(<SquarePlus />, <>Bajá hasta <b>Agregar a inicio</b> (o «a pantalla de inicio»).</>)}
              {paso(<b>OK</b>, <>Si aparece <b>Abrir como app web</b>, dejalo prendido, y tocá <b>Agregar</b>. La primera vez que la abras desde ahí, entrá de nuevo con la misma cuenta.</>)}
            </> : esCelular ? <>
              {paso(<EllipsisVertical />, <>Tocá los <b>tres puntos</b> del navegador, arriba a la derecha.</>)}
              {paso(<SquarePlus />, <>Elegí <b>Agregar a la pantalla principal</b> o <b>Instalar app</b>.</>)}
              {paso(<b>OK</b>, <>Confirmá con <b>Instalar</b>. El ícono aparece junto a tus otras apps.</>)}
            </> : <>
              {paso(<MonitorDown />, <>En Chrome o Edge, tocá el ícono de <b>instalar</b> al final de la barra de direcciones.</>)}
              {paso(<Share />, <>Para tenerla en el celular, abrí este mismo enlace desde ahí.</>)}
            </>}</ol>}
        {esCelular && <Boton tipo="suave" onClick={() => { marcarFijada(true); avisar('Perfecto, no te lo pedimos más', { accion: { texto: 'Deshacer', hacer: () => marcarFijada(false) } }); alCerrar() }}>Ya la fijé</Boton>}
        {primera && <Boton tipo="texto" onClick={alCerrar}>Ahora no</Boton>}
      </>}
  </Hoja>
}
/** La primera vez que alguien entra desde el celular, se lo muestra una sola vez. */
export function InstalarAlEmpezar() {
  const estado = useInstalacion(), [ver, setVer] = useState(() => esCelular && estado !== 'fijada' && !guardado.leer('instalar'))
  return ver ? <Instalar primera alCerrar={() => { guardado.poner('instalar', 'visto'); setVer(false) }} /> : null
}
