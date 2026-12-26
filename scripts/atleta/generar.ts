// npm run atleta            → rehace todas las imágenes del atleta en public/atleta
// npm run atleta -- minis   → rehace solo las versiones livianas, a partir de las imágenes que ya están
// npm run atleta -- <poses> grande → solo la contextura grande de esas poses (sin poses, de todas), sin tocar las otras dos
// npm run atleta -- prueba  → una lámina con todas las poses, para mirar (no toca public)
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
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
const cerrar = async () => { await cdp('Browser.close'); await espera(500); nav.kill(); process.exit() }
// Versión liviana de cada tira: es la que se ve en chico, y la que aparece primero mientras llega la grande.
const CHICA = 0.55
async function achicar(pose: string, f: any, cuerpos = 'abc') {
  f.mw = Math.round(f.w * CHICA); f.mh = Math.round(f.h * CHICA); let kb = 0
  for (const c of cuerpos) for (const [cual, q] of [['', 0.62], ['-ropa', 0.4], ...[1, 2, 3, 4, 5].map(h => [h, 0.5])] as [string, number][]) {
    const a = `public/atleta/${pose}-${c}${cual}`
    if (!existsSync(a + '.webp')) throw new Error('Falta ' + a)
    const b = Buffer.from(await ev(`(async()=>{const i=await createImageBitmap(await(await fetch('data:image/webp;base64,${readFileSync(a + '.webp').toString('base64')}')).blob()),c=new OffscreenCanvas(${f.mw * f.cols},${f.mh * Math.ceil(f.n / f.cols)}),x=c.getContext('2d');x.imageSmoothingQuality='high';for(let k=0;k<${f.n};k++){const X=k%${f.cols},Y=Math.floor(k/${f.cols});x.drawImage(i,X*${f.w},Y*${f.h},${f.w},${f.h},X*${f.mw},Y*${f.mh},${f.mw},${f.mh})}return webp(c,${q})})()`), 'base64')
    writeFileSync(a + '-m.webp', b); kb += b.length / 1024
  }
  return Math.round(kb)
}
if (process.argv[2] === 'minis') {
  const f = JSON.parse(readFileSync('src/atletas.json', 'utf8'))
  for (const p of process.argv[3] ? process.argv.slice(3) : Object.keys(POSES)) console.log(p, await achicar(p, f[p]), 'KB en total')
  writeFileSync('src/atletas.json', JSON.stringify(f, null, 1) + '\n'); await cerrar()
}
const t0 = Date.now(); console.log('placa', await ev('armar()'), Date.now() - t0, 'ms')
const tw = Date.now(); await ev(`cuadro(${JSON.stringify({ ...cuadro3d('correr', 0), caja: [-92, -76, 184] })},16,16,1,0).then(c=>webp(c,.5))`); console.log('primer trazo', Date.now() - tw, 'ms')

const poses = Object.keys(POSES), arg = process.argv.slice(2)
if (arg[0] === 'prueba') {
  const cual = arg[1] ? arg[1].split(',') : poses, T = Number(arg[2] ?? 320), n = Number(arg[3] ?? 1), cuerpo = arg[5] ? Number(arg[5]) : undefined, F = cual.flatMap(p => Array.from({ length: n }, (_, i) => ({ ...cuadro3d(p, POSES[p].quieto + i / n, cuerpo), caja: [-104, -84, 208] })))
  const col = Math.min(5, F.length)
  const b = await ev(`(async()=>{const F=${JSON.stringify(F)},c=new OffscreenCanvas(${col * T},${Math.ceil(F.length / col) * T}),x=c.getContext('2d');for(let i=0;i<F.length;i++){const X=i%${col}*${T},Y=Math.floor(i/${col})*${T};x.fillStyle=['#fff','#0b0b0c','#ff5200'][i%3];x.fillRect(X,Y,${T},${T});x.drawImage(await cuadro(F[i],${T},${T},2,0),X,Y)}return webp(c,.92)})()`)
  const s = await ev(`(async()=>{const i=await createImageBitmap(await(await fetch('data:image/webp;base64,${b}')).blob());const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/png').split(',')[1]})()`)
  writeFileSync(arg[4] ?? 'prueba.png', Buffer.from(s, 'base64')); console.log(F.length, 'cuadros', Date.now() - tw, 'ms desde el primer trazo'); await cerrar()
}
if (arg[0] === 'peinados') {
  const T = 300, p = arg[1] ?? 'correr', F = [1, 0].flatMap(c => [0, 1, 2, 3, 4, 5].map(h => ({ ...cuadro3d(p, POSES[p].quieto, c), peinado: h })))
  const b = await ev(`(async()=>{const F=${JSON.stringify(F)},c=new OffscreenCanvas(6*${T},2*${T}),x=c.getContext('2d');x.fillStyle='#ff5200';x.fillRect(0,0,1800,600);for(let i=0;i<12;i++){const f=F[i],k=[f.J[2][0]*Math.cos(f.yaw)-30,f.J[2][1]-44,64];x.drawImage(await cuadro({...f,caja:k},${T},${T},2,0),(i%6)*${T},Math.floor(i/6)*${T})}const z=document.createElement('canvas');z.width=1800;z.height=600;z.getContext('2d').drawImage(c,0,0);return z.toDataURL('image/png').split(',')[1]})()`)
  writeFileSync('peinados.png', Buffer.from(b, 'base64')); if (!arg[2]) await cerrar(); arg.splice(0, 2)
}
// ── Material de la app ──
const N = 24, COLS = 6, VISTA = [-120, -90, 240], SAL = 'public/atleta', NARANJA = '#ff5200'
mkdirSync(SAL, { recursive: true })
const guarda = async (nombre: string, x: string, q: number) => { const b = Buffer.from(await ev(`(async()=>webp(await ${x},${q}))()`), 'base64'); writeFileSync(`${SAL}/${nombre}.webp`, b); return Math.round(b.length / 1024) }
const lista = arg.some(x => POSES[x]) ? arg.filter(x => POSES[x]) : poses, soloGrande = arg.includes('grande'), ficha: Record<string, any> = (() => { try { return JSON.parse(readFileSync('src/atletas.json', 'utf8')) } catch { return {} } })()
// Cada pose sale en tres contexturas (a, b, c) y con seis peinados. Los peinados son tiras aparte, que se apoyan encima: así
// cada persona baja solo su cuerpo y su pelo.
const PELOS = [1, 2, 3, 4, 5]
for (const pose of lista) {
  const cuerpos = soloGrande ? 'c' : 'abc', todos = [...cuerpos].map(x => ({ a: 1, b: 0, c: -1 })[x]!).map(c => ({ F: Array.from({ length: N }, (_, i) => ({ ...cuadro3d(pose, i / N, c), caja: VISTA })), Q: { ...cuadro3d(pose, POSES[pose].quieto, c), caja: VISTA } }))
  // un solo encuadre para todas las contexturas y todos los peinados
  const m: number[][] = await ev(`(async()=>{const r=[];for(const f of ${JSON.stringify(todos.flatMap(t => t.F))})for(const peinado of [2,4])r.push(await medir({...f,peinado}));return r})()`)
  const a = [Math.min(...m.map(v => v[0])) - 2, Math.min(...m.map(v => v[1])) - 2, Math.max(...m.map(v => v[2])) + 2, Math.max(...m.map(v => v[3])) + 2]
  if (soloGrande) { // las medidas de la tira ya están fijas: se ajusta el encuadre a esa proporción, apoyado abajo y centrado
    const r = ficha[pose].w / ficha[pose].h, mas = Math.max(0, (a[3] - a[1]) * r - (a[2] - a[0])) / 2; a[0] -= mas; a[2] += mas; a[3] = a[1] + (a[2] - a[0]) / r }
  const an = a[2] - a[0], al = a[3] - a[1], esc = (pose === 'correr' ? 640 : 520) / Math.max(al, an * 0.8), fw = soloGrande ? ficha[pose].w : Math.round(an * esc), fh = soloGrande ? ficha[pose].h : Math.round(al * esc), caja = [a[0], a[1], an]
  let kb: number[] = []
  for (const [i, { F, Q }] of todos.entries()) {
    const n = pose + '-' + cuerpos[i], T = (peinado: number) => JSON.stringify(F.map(f => ({ ...f, caja, peinado })))
    kb.push(await guarda(n, `tira(${T(0)},${fw},${fh},${COLS},2)`, 0.62), await guarda(n + '-ropa', `tira(${T(0)},${fw},${fh},${COLS},2,1)`, 0.4))
    for (const h of PELOS) kb.push(await guarda(n + h, `tira(${T(h)},${fw},${fh},${COLS},2,2)`, 0.5))
    // retrato: cabeza y torso, para el avatar
    const cab = Q.J[2], hom = Q.J[1], L = pose === 'nadar' ? 92 : 80, re = { ...Q, caja: [(cab[0] * 0.55 + hom[0] * 0.45) * Math.cos(Q.yaw) - L / 2, cab[1] - L * 0.64, L] }
    for (const h of [0, ...PELOS]) await guarda(n + h + '-retrato', `vestir(${JSON.stringify({ ...re, peinado: h })},176,176,3,null)`, 0.8)
  }
  if (arg.includes('iconos')) { // ícono: la pose más clara, con la ropa naranja, en un cuadrado
    const Q = { ...cuadro3d(pose, POSES[pose].quieto), caja: VISTA, peinado: 4 }, q: number[] = await ev(`medir(${JSON.stringify(Q)})`), lado = Math.max(q[2] - q[0], q[3] - q[1]) + 4
    kb.push(await guarda(pose + '-icono', `vestir(${JSON.stringify({ ...Q, caja: [(q[0] + q[2] - lado) / 2, (q[1] + q[3] - lado) / 2, lado] })},176,176,4,'${NARANJA}')`, 0.86))
  }
  ficha[pose] = { w: fw, h: fh, n: N, cols: COLS, ms: POSES[pose].ms, quieto: Math.round(POSES[pose].quieto * N) % N }
  await achicar(pose, ficha[pose], cuerpos)
  writeFileSync('src/atletas.json', JSON.stringify(ficha, null, 1) + '\n'); console.log(pose, fw + 'x' + fh, kb.join(' '), 'KB', Date.now() - t0, 'ms')
}
await cerrar()
export {}
