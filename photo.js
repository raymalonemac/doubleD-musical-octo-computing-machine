/* Photographed materials and the light of a real room. */
import { HAND } from './lean.js';
const url = n => new URL('./photo/' + n, import.meta.url).href, pics = new Map();
const load = n => { let p = pics.get(n); if (!p) { const i = new Image(); p = new Promise(r => { i.onload = () => r(i); i.onerror = () => r(null); }); i.src = url(n); pics.set(n, p); } return p; };
const env = await Promise.race([load('env-room.png'), new Promise(r => setTimeout(() => r(null), 3500))]);
export function photo(THREE, name, { srgb = true, rx = 1, ry = rx } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 2; const q = c.getContext('2d'); q.fillStyle = srgb ? '#8a8a88' : '#8080ff'; q.fillRect(0, 0, 2, 2);
  const t = new THREE.Texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
  load(name + '.jpg').then(i => { if (!i) return; const m = HAND ? 512 : 1024; let im = i; if (i.width > m) { im = document.createElement('canvas'); im.width = m; im.height = Math.round(i.height * m / i.width); im.getContext('2d').drawImage(i, 0, 0, im.width, im.height); } t.dispose(); t.source = new (THREE.TextureSource || THREE.Source)(im); t.needsUpdate = true; });
  return t; }
/* the picture holds the logarithm of the light */
export function roomLight(THREE) { if (!env) return null; const c = document.createElement('canvas'), w = c.width = env.width, h = c.height = env.height, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(env, 0, 0); const d = g.getImageData(0, 0, w, h).data, o = new Uint16Array(w * h * 4), H = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; for (let k = 0; k < 3; k++) o[b + k] = H((2 ** (d[a + k] / 25.5) - 1) / 8); o[b + 3] = H(1); }
  const t = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
