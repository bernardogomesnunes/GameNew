// Many models side by side on one picture, without starting the game (a few seconds):
//   node tools/model-sheet.mjs ids out.png [stateJSON] [yawDeg] [pitchDeg] [columns] [zoom]
// The state is a person's (src/render/personPose.js makeState): {"windup":true}, {"attack":0.45}, {"stride":1,"phase":1.5}.
// `--size=700x800` makes each picture larger.
// `--from=dir` reads the .glb files from another folder, to compare before and after.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const from = process.argv.find((a) => a.startsWith('--from='))?.slice(7);
const [list, out, state = '{}', yaw = '-150', pitch = '8', columns = '7', zoom = '1'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const [W, H] = (process.argv.find((a) => a.startsWith('--size='))?.slice(7) ?? '300x420').split('x').map(Number);
const ids = list.split(','), cols = Math.min(Number(columns), ids.length);
const server = await createServer({ configFile: false, envDir: false, logLevel: 'error', optimizeDeps: { include: ['three', 'three/examples/jsm/loaders/GLTFLoader.js', 'three/examples/jsm/utils/BufferGeometryUtils.js'], noDiscovery: true },
  server: { host: '127.0.0.1', port: 0, hmr: false, fs: { allow: [process.cwd(), fileURLToPath(new URL('../../../../', import.meta.resolve('vite')))] } } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ?? '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W * cols, height: H * Math.ceil(ids.length / cols) } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.route('**/*', (r) => {
  const u = new URL(r.request().url());
  if (u.hostname !== '127.0.0.1') return r.abort();
  if (u.pathname === '/sheet') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;line-height:0">' });
  if (u.pathname.endsWith('models/index.json')) return r.fulfill({ json: ids });
  const file = from && u.pathname.endsWith('.glb') && join(from, u.pathname.split('/').pop());
  return file && existsSync(file) ? r.fulfill({ body: readFileSync(file) }) : r.continue();
});
await page.goto(base + 'sheet');
await page.evaluate(async ([ids, state, yaw, pitch, zoom, W, H]) => {
  const { Crowd, modelKit, loadModels } = await import('/src/render/Models.js');
  const { makePose, makeState, posePerson, traitsOf } = await import('/src/render/personPose.js');
  await loadModels();
  const T = await import('/@id/three');
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.setClearColor(0xb9d3d6);
  for (const id of ids) {
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x9a8a7a, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 1.8); sun.position.set(-3, 6, -4); scene.add(sun);
    const kit = modelKit(id), crowd = new Crowd(scene, kit, 1), pose = posePerson(makePose(), { ...makeState(), ...state }, traitsOf(id));
    crowd.begin(); crowd.add(new T.Matrix4().makeTranslation(0, -(pose.drop ?? 0), 0), pose); crowd.end();
    const box = new T.Box3();
    for (const m of crowd.meshes) if (m) { m.updateMatrixWorld(); box.union(new T.Box3().setFromObject(m)); }
    const size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
    const R = Math.max(size.x * H / W, size.y, size.z * H / W) * 1.6 / zoom, y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
    const cam = new T.PerspectiveCamera(35, W / H, 0.05, 500);
    if (zoom > 1) mid.y = box.max.y - size.y / zoom / 2;
    cam.position.set(mid.x + Math.sin(y) * Math.cos(p) * R, mid.y + Math.sin(p) * R, mid.z + Math.cos(y) * Math.cos(p) * R);
    cam.lookAt(mid);
    r.render(scene, cam);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(r.domElement, 0, 0);
    let tris = 0; for (const b of kit.bones) if (b.geometry) tris += (b.geometry.index?.count ?? 0) / 3;
    g.font = '14px sans-serif'; g.fillStyle = '#123'; g.fillText(`${id}  ${tris}`, 8, 18);
    document.body.appendChild(c);
  }
}, [ids, JSON.parse(state), Number(yaw), Number(pitch), Number(zoom), W, H]);
await page.screenshot({ path: out });
await browser.close(); await server.close();
