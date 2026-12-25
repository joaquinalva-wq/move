import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Le dice al service worker qué archivos guardar para que la app abra sin conexión, y qué frase mostrar cada día.
// Quedan afuera el modo prueba (pesa mucho) y los alfabetos que no usamos.
function guardarSinConexion(): Plugin {
  return {
    name: 'guardar-sin-conexion',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const archivos = Object.keys(bundle)
        .filter(a => /\.(js|css)$/.test(a) ? !/motorPrueba|pglite/i.test(a) : /-latin-(standard|wght)-.*\.woff2$/.test(a))
        .sort()
      const mensajes = JSON.stringify(JSON.parse(readFileSync('src/frases.json', 'utf8')).map(({ f, q }: { f: string; q: string }) => ({ q, t: `«${f}»` })))
      const version = createHash('sha256').update(archivos.join() + mensajes).digest('hex').slice(0, 10)
      const ruta = join(dir!, 'sw.js')
      const antes = readFileSync(ruta, 'utf8')
      const despues = antes
        .replace("const VERSION = 'desarrollo'", `const VERSION = '${version}'`)
        .replace('const ARCHIVOS = []', `const ARCHIVOS = ${JSON.stringify(archivos)}`)
        .replace('const MENSAJES = []', () => `const MENSAJES = ${mensajes}`)
      if (!despues.includes(version) || /const (ARCHIVOS|MENSAJES) = \[\]/.test(despues)) this.error('No se pudo completar sw.js con la lista de archivos')
      writeFileSync(ruta, despues)
    },
  }
}

// Dirección pública (SITIO, sin barra final): WhatsApp necesita la imagen de la vista previa con la dirección completa.
const sitio = (process.env.SITIO ?? '').replace(/\/+$/, '')

export default defineConfig({
  // En GitHub Pages la app vive en una carpeta: BASE=/move/. En un dominio propio, la raíz.
  base: process.env.BASE ?? '/',
  plugins: [react(), guardarSinConexion(), { name: 'sitio', transformIndexHtml: { order: 'pre', handler: h => h.replace('%SITIO%', sitio) } }],
  // PGlite (el modo prueba) trae su propio WebAssembly: no hay que reempaquetarlo.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5180, strictPort: true },
})
