// npm run atleta            → rehace todas las imágenes del atleta en public/atleta
// npm run atleta -- prueba  → una lámina con todas las poses, para mirar (no toca public)
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { POSES } from './poses'
import { cuadro3d } from './esqueleto'

const EDGE = process.env.NAVEGADOR ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', P = 9700 + Math.floor(Math.random() * 200)
const nav = spawn(EDGE, ['--headless=new', '--remote-debugging-port=' + P, '--user-data-dir=' + join(tmpdir(), 'atleta-' + P), '--no-first-run', '--enable-gpu', '--use-angle=vulkan', '--ignore-gpu-blocklist', 'about:blank'], { stdio: 'ignore' })
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))
let ws: WebSocket | undefined
for (let i = 0; i < 40 && !ws; i++) { await espera(300); try { const l: any[] = await (await fetch(`http://127.0.0.1:${P}/json`)).json(); const t = l.find(x => x.type === 'page'); if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => { ws!.onopen = r }) } } catch { ws = undefined } }
if (!ws) throw new Error('No abrió el navegador')
let id = 0; const pend: Record<number, (v: any) => void> = {}
ws.onmessage = e => { const m = JSON.parse(String(e.data)); if (m.id) pend[m.id]?.(m) }
const cdp = (method: string, params = {}) => new Promise<any>(r => { pend[++id] = r; ws!.send(JSON.stringify({ id, method, params })) })
const ev = async (x: string) => { const r = await cdp('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'falló'); return r.result.result.value }
await cdp('Page.navigate', { url: pathToFileURL(join(import.meta.dirname, 'lienzo.html')).href }); await espera(800)
const t0 = Date.now(); console.log('placa', await ev('armar()'), Date.now() - t0, 'ms')
const tw = Date.now(); await ev(`cuadro(${JSON.stringify({ ...cuadro3d('correr', 0), caja: [-92, -76, 184] })},16,16,1,0).then(c=>webp(c,.5))`); console.log('primer trazo', Date.now() - tw, 'ms')
const cerrar = async () => { await cdp('Browser.close'); await espera(500); nav.kill(); process.exit() }

const poses = Object.keys(POSES), arg = process.argv.slice(2)
if (arg[0] === 'prueba') {
  const cual = arg[1] ? arg[1].split(',') : poses, T = Number(arg[2] ?? 320), n = Number(arg[3] ?? 1), F = cual.flatMap(p => Array.from({ length: n }, (_, i) => ({ ...cuadro3d(p, POSES[p].quieto + i / n), caja: [-104, -84, 208] })))
  const col = Math.min(5, F.length)
  const b = await ev(`(async()=>{const F=${JSON.stringify(F)},c=new OffscreenCanvas(${col * T},${Math.ceil(F.length / col) * T}),x=c.getContext('2d');for(let i=0;i<F.length;i++){const X=i%${col}*${T},Y=Math.floor(i/${col})*${T};x.fillStyle=['#fff','#0b0b0c','#ff5200'][i%3];x.fillRect(X,Y,${T},${T});x.drawImage(await cuadro(F[i],${T},${T},2,0),X,Y)}return webp(c,.92)})()`)
  const s = await ev(`(async()=>{const i=await createImageBitmap(await(await fetch('data:image/webp;base64,${b}')).blob());const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/png').split(',')[1]})()`)
  writeFileSync(arg[4] ?? 'prueba.png', Buffer.from(s, 'base64')); console.log(F.length, 'cuadros', Date.now() - tw, 'ms desde el primer trazo'); await cerrar()
}
// ── Material de la app ──
const N = 24, COLS = 6, VISTA = [-120, -90, 240], SAL = 'public/atleta', NARANJA = '#ff5200'
mkdirSync(SAL, { recursive: true })
const guarda = async (nombre: string, x: string, q: number) => { const b = Buffer.from(await ev(`(async()=>webp(await ${x},${q}))()`), 'base64'); writeFileSync(`${SAL}/${nombre}.webp`, b); return Math.round(b.length / 1024) }
const lista = arg.length ? arg : poses, ficha: Record<string, any> = (() => { try { return JSON.parse(readFileSync('src/atletas.json', 'utf8')) } catch { return {} } })()
for (const pose of lista) {
  const F = Array.from({ length: N }, (_, i) => ({ ...cuadro3d(pose, i / N), caja: VISTA })), Q = { ...cuadro3d(pose, POSES[pose].quieto), caja: VISTA }
  const m: number[][] = await ev(`(async()=>{const r=[];for(const f of ${JSON.stringify([...F, Q])})r.push(await medir(f));return r})()`)
  const a = [Math.min(...m.map(v => v[0])) - 2, Math.min(...m.map(v => v[1])) - 2, Math.max(...m.map(v => v[2])) + 2, Math.max(...m.map(v => v[3])) + 2]
  const an = a[2] - a[0], al = a[3] - a[1], esc = (pose === 'correr' ? 680 : 540) / Math.max(al, an * 0.8), fw = Math.round(an * esc), fh = Math.round(al * esc), caja = [a[0], a[1], an]
  const T = JSON.stringify(F.map(f => ({ ...f, caja })))
  const kb = [await guarda(pose, `tira(${T},${fw},${fh},${COLS},2)`, 0.8), await guarda(pose + '-ropa', `tira(${T},${fw},${fh},${COLS},2,1)`, 0.5)]
  // ícono: la pose más clara, con la ropa naranja, en un cuadrado
  const q = m[N], lado = Math.max(q[2] - q[0], q[3] - q[1]) + 4, ic = { ...Q, caja: [(q[0] + q[2] - lado) / 2, (q[1] + q[3] - lado) / 2, lado] }
  kb.push(await guarda(pose + '-icono', `vestir(${JSON.stringify(ic)},176,176,4,'${NARANJA}')`, 0.86))
  // retrato: cabeza y torso, para el avatar
  const cab = Q.J[2], hom = Q.J[1], L = pose === 'nadar' ? 92 : 78, re = { ...Q, caja: [(cab[0] * 0.55 + hom[0] * 0.45) * Math.cos(Q.yaw) - L / 2, cab[1] - L * 0.66, L] }
  kb.push(await guarda(pose + '-retrato', `vestir(${JSON.stringify(re)},208,208,3,null)`, 0.86))
  ficha[pose] = { w: fw, h: fh, n: N, cols: COLS, ms: POSES[pose].ms, quieto: Math.round(POSES[pose].quieto * N) % N, esc: +esc.toFixed(3) }
  writeFileSync('src/atletas.json', JSON.stringify(ficha, null, 1) + '\n'); console.log(pose, fw + 'x' + fh, kb.join(' '), 'KB', Date.now() - t0, 'ms')
}
await cerrar()
export {}
