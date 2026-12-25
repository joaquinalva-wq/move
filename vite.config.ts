import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Le dice al service worker qué archivos guardar para que la app abra sin conexión.
// Quedan afuera el modo prueba (pesa mucho) y los alfabetos que no usamos.
function guardarSinConexion(): Plugin {
  return {
    name: 'guardar-sin-conexion',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      const archivos = Object.keys(bundle)
        .filter(a => /\.(js|css)$/.test(a) ? !/motorPrueba|pglite/i.test(a) : /-latin-(standard|wght)-.*\.woff2$/.test(a))
        .map(a => '/' + a).sort()
      const version = createHash('sha256').update(archivos.join()).digest('hex').slice(0, 10)
      const ruta = join(dir!, 'sw.js')
      const antes = readFileSync(ruta, 'utf8')
      const despues = antes
        .replace("const VERSION = 'desarrollo'", `const VERSION = '${version}'`)
        .replace('const ARCHIVOS = []', `const ARCHIVOS = ${JSON.stringify(archivos)}`)
      if (!despues.includes(version) || despues.includes('const ARCHIVOS = []')) this.error('No se pudo completar sw.js con la lista de archivos')
      writeFileSync(ruta, despues)
    },
  }
}

export default defineConfig({
  plugins: [react(), guardarSinConexion()],
  // PGlite (el modo prueba) trae su propio WebAssembly: no hay que reempaquetarlo.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5180, strictPort: true },
})
