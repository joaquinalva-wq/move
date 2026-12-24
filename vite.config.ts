import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // PGlite (el modo prueba) trae su propio WebAssembly: no hay que reempaquetarlo.
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5180, strictPort: true },
})
