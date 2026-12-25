import { createRoot } from 'react-dom/client'
import '@fontsource-variable/sofia-sans-extra-condensed/wght.css'
import '@fontsource-variable/sofia-sans-extra-condensed/wght-italic.css'
import '@fontsource-variable/sofia-sans/wght.css'
import './estilos.css'
import './instalacion'
import { App } from './App'

createRoot(document.getElementById('app')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')

// Si se publicó una versión nueva con la página abierta, los archivos de la anterior ya no están:
// se recarga una vez para tomar la nueva (la marca de tiempo evita recargar en círculo).
addEventListener('vite:preloadError', () => {
  if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem('recarga') ?? 0) < 10_000) return
  sessionStorage.setItem('recarga', String(Date.now()))
  location.reload()
})
