/* ---------------------------------------------------------------------------
   THE ROOM ROUND THE RACK. In VR Lab a much larger file has this name and builds
   every shop in town; this one has only what rack-vr.js asks of it: walls,
   floor, lamps, two plants, the sound's way out, and the list of what a hand
   may take hold of.
   --------------------------------------------------------------------------- */
import { photo, roomLight } from './photo.js';
import { PHONE, HEADSET2 } from './lean.js';
function frond(THREE, n = 10) { const P = [], I = [], U = []; for (let i = 0; i <= n; i++) { const u = i / n, a = u * 1.75, y = Math.sin(a) * .62, z = (1 - Math.cos(a)) * .62 + u * .12, w = u < .22 ? .012 : .15 * Math.pow(Math.sin(Math.PI * Math.pow((u - .22) / .78, .72)), .85) + .002; for (let k = -2; k <= 2; k++) { const v = k / 2; P.push(v * w, y + Math.abs(v) * w * .35 * Math.cos(a) + Math.sin(u * 19) * .006 * Math.abs(v), z - Math.abs(v) * w * .35 * Math.sin(a)); U.push(v * .5 + .5, u); } } for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k; I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
export function kit({ THREE, scene, low }, seed, W, D) {
  const group = new THREE.Group(), keys = [], ticks = [], starts = [], stops = [], P = Math.PI, lean = low || PHONE || HEADSET2; scene.add(group);
  let s = seed * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ENV = roomLight(THREE);
  const add = (g, m, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.receiveShadow = true; group.add(o); return o; };
  const std = o => new THREE.MeshStandardMaterial({ envMap: ENV, envMapIntensity: .5, ...o });
  const tex = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lean ? 4 : 8; return t; };
  const shell = (w, d, h, { floor, ceil, wall }) => { const pl = (a, b, m, ...at) => add(new THREE.PlaneGeometry(a, b), m, ...at); pl(w, d, floor, 0, 0, 0, -P / 2); pl(w, d, ceil, 0, h, 0, P / 2); pl(w, h, wall, 0, h / 2, -d / 2); pl(w, h, wall, 0, h / 2, d / 2, 0, P); pl(d, h, wall, -w / 2, h / 2, 0, 0, P / 2); pl(d, h, wall, w / 2, h / 2, 0, 0, -P / 2); };
  const floor = (kind, tint, _, per) => std({ map: photo(THREE, kind, { rx: W / per, ry: D / per }), normalMap: photo(THREE, kind + '-n', { rx: W / per, ry: D / per, srgb: false }), color: '#d9c7b4', roughness: .62 });
  const rug = (x, z, w, d, c) => add(new THREE.BoxGeometry(w, .012, d), std({ color: c, roughness: 1, envMapIntensity: .2 }), x, .008, z);
  const sky = (a, b, k) => { group.add(new THREE.HemisphereLight(a, b, k * .55)); const l = new THREE.DirectionalLight('#fff4e6', 1.25); l.position.set(1.8, 4.6, 3); l.target.position.set(0, 1, -2.6); if (!lean) { l.castShadow = true; l.shadow.mapSize.set(4096, 2048); const c = l.shadow.camera; c.left = -7; c.right = 7; c.top = 3; c.bottom = -3; c.near = .5; c.far = 9; l.shadow.bias = -.0004; l.shadow.normalBias = .008; } group.add(l, l.target); };
  /* the long lamp is drawn by six bulbs; two of them light what stands under it, the others are only seen */
  let n = 0; const bulb = (x, y, z, c, k) => { if (n++ % 2 === 0 && !lean) { const l = new THREE.PointLight(c, k * 2.2, 6, 2); l.position.set(x, y - .1, z + .2); group.add(l); } };
  const leaf = std({ roughness: .48, side: THREE.DoubleSide }), leafG = frond(THREE, lean ? 6 : 12);
  const greenery = (x, z, k, pot) => { const L = (pts, m) => add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 32), m, x, 0, z).scale.setScalar(k * .46); L([[0, 0], [.31, 0], [.35, .03], [.45, .80], [.5, .82], [.5, 1], [.45, 1], [.43, .88]], std({ color: pot, roughness: .7 })); L([[.44, .88], [0, .90]], std({ color: '#2a1d14', roughness: 1 }));
    const N = lean ? 12 : 24, o = new THREE.InstancedMesh(leafG, leaf, N), d = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < N; i++) { const a = i * 2.4 + rnd() * .5, q = i / N, l = k * (.75 + rnd() * .45); d.position.set(x + Math.sin(a) * .05 * k, .38 * k, z + Math.cos(a) * .05 * k); d.rotation.set(0, a, 0); d.scale.set(l * (1 + rnd() * .5), l * (1.5 - q * .75 + rnd() * .2), l * (.55 + q * .75)); d.updateMatrix(); o.setMatrixAt(i, d.matrix); o.setColorAt(i, c.set(['#2c5a2a', '#356a30', '#25502a'][i % 3])); } o.frustumCulled = false; group.add(o); };
  let ac = null, out = null, sleep = 0; const audio = () => { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.connect(ac.destination); } catch (_) { return null; } return { ac, out }; };
  const api = ({ start, extra }) => Object.assign({ group, console: keys, start, update: (t, dt, hov) => { for (const f of ticks) f(t, dt, hov); }, disarm: () => { for (const f of stops) f(); clearTimeout(sleep); sleep = setTimeout(() => { if (ac) ac.suspend(); }, 500); }, arm: () => { clearTimeout(sleep); const a = audio(); if (a && a.ac.state !== 'running') a.ac.resume(); for (const f of starts) f(); }, wake: () => { if (ac && ac.state !== 'running') ac.resume(); }, get ac() { return ac; } }, extra);
  const R = { THREE, group, keys, ticks, starts, stops, rnd, ENV, GEOS: {}, MATS: {}, put() {}, at() {}, shell, bulb, greenery, audio, api, build() {}, exitDoor() {} };
  return { R, W, D, floor, sky, rug, tex };
}
