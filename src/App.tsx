import { lazy, Suspense } from 'react'
import { actual, ir, useRuta } from './ruta'
import { Avisos, Esperando, guardado } from './comunes'
import { esApp } from './instalacion'
import { pedidoVigente } from './ingreso'
import { Landing } from './pantallas/Landing'

// La página de entrada no carga nada del sistema: abre rápido con datos móviles.
const Adentro = lazy(() => import('./Adentro'))
const Bases = lazy(() => import('./pantallas/Legales').then(m => ({ default: m.Bases })))
const Privacidad = lazy(() => import('./pantallas/Legales').then(m => ({ default: m.Privacidad })))
const Metodo = lazy(() => import('./pantallas/Metodo'))
const Salud = lazy(() => import('./pantallas/Salud'))
const Ideas = lazy(() => import('./pantallas/Ideas'))

// Quien ya entró en este dispositivo, abre desde el ícono o fue a buscar su código al mail no pasa por la presentación.
if (actual().split('?')[0] === '/' && (guardado.leer('dentro') || esApp() || pedidoVigente(guardado.leer('codigo')))) ir('/inicio', true)

export function App() {
  const { camino } = useRuta()
  const Pantalla = camino === '/' ? Landing : camino === '/bases' ? Bases : camino === '/privacidad' ? Privacidad : camino === '/metodo' ? Metodo : camino === '/salud' ? Salud : camino === '/ideas' ? Ideas : Adentro
  return <><Suspense fallback={<Esperando />}><Pantalla /></Suspense><Avisos /></>
}
