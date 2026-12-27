/* ---------------------------------------------------------------------------
   THE CAMERAMAN. Behind your shoulder, he follows what you plug, what you have
   in your hands, where you look and how you ride along the rail. No picture is
   taken: only where everything was, thirty times a second, and what happened,
   and when. The film is made later, from the file, in front of whatever one
   likes.

   The file (JSON), lengths in millimetres, turns as quaternions x 10000, t in ms:
     film: 1, fps, room        what it is, and the axes (x right, y up, z towards you when you face the first wall)
     start                     the whole patch as it was when the film began (the same as a kept patch)
     rows                      names of the numbers in each line of f
     f   [[t, ...], ...]       head, left hand, right hand (nought when there is none), the seat along the rail,
                               the cameraman: where he is, what he looks at, how wide (degrees x 10)
     e   [[t, what, ...], ...] take / drop [kind, which], plug / unplug [out, in, colour], set [module, name, value],
                               look [module], move [module, x, y], shot [name], mute
   What is recorded of you is enough to make other cameras afterwards.
   --------------------------------------------------------------------------- */
const ROWS = ['t', 'hx', 'hy', 'hz', 'hqx', 'hqy', 'hqz', 'hqw', 'lx', 'ly', 'lz', 'lqx', 'lqy', 'lqz', 'lqw', 'rx', 'ry', 'rz', 'rqx', 'rqy', 'rqz', 'rqw', 'seat', 'cx', 'cy', 'cz', 'tx', 'ty', 'tz', 'fov'], FPS = 30, LONGEST = 40 * 60e3;

/* kept in the browser ten seconds at a time, so that a film cut short is not a film lost; VR Lab and the rack's own page share them (same host) */
const base = () => new Promise((ok, no) => { const r = indexedDB.open('rack-films', 1); r.onupgradeneeded = () => { r.result.createObjectStore('films', { keyPath: 'id' }); r.result.createObjectStore('bits', { keyPath: ['id', 'n'] }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (stores, mode, fn) => { const db = await base(); try { return await new Promise((ok, no) => { const t = db.transaction(stores, mode), q = fn(...stores.map(s => t.objectStore(s))); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
export const films = { list: async () => { try { return (await run(['films'], 'readonly', f => f.getAll())).sort((a, b) => b.id - a.id); } catch (_) { return []; } },
  read: async id => { const h = await run(['films'], 'readonly', f => f.get(id)), b = await run(['bits'], 'readonly', q => q.getAll(IDBKeyRange.bound([id, 0], [id, 1e9]))); return { ...h.head, ms: h.ms, f: b.flatMap(q => q.f), e: b.flatMap(q => q.e) }; },
  del: id => run(['films', 'bits'], 'readwrite', (f, b) => { f.delete(id); b.delete(IDBKeyRange.bound([id, 0], [id, 1e9])); }),
  save: async id => { const d = await films.read(id), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })); a.download = 'film-' + new Date(id).toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } };

/* space: the rack; hands: () => [{ side: 'left' | 'right', o: what it is, or null }]; point: () => where the pointer is on a screen without hands; along: () => the seat's place on the rail; tell(on): the red lamp */
export function makeFilm({ THREE, camera, space, hands, point = () => null, along, tell = () => {} }) {
  const V = () => new THREE.Vector3(), R = space._rack, cam = { p: V(), v: V(), to: V(), tv: V(), fov: 46, side: 1, since: 0, shot: '' }, hp = V(), hq = new THREE.Quaternion(), d = V(), r = V(), want = V(), sub = V(), a = V(), b = V(), q = new THREE.Quaternion(), s = V(), up = new THREE.Vector3(0, 1, 0), last = V();
  let on = false, id = 0, n = 0, t0 = 0, now = 0, next = 0, cut = 0, F = [], E = [], was = null, busy = 0, seat0 = 0, ride = 0, eye = '', saving = Promise.resolve();
  const mm = v => Math.round(v * 1000), qq = v => Math.round(v * 10000), ev = (...x) => E.push([Math.round(now), ...x]);
  /* everything as it stands, to see at each picture what has changed */
  const look = () => { const k = {}, at = {}; for (const i in R.mods) { const m = R.mods[i]; k[i] = { ...m.k }; at[i] = [m.tx ?? m.X, m.ty ?? m.Y]; } return { k, at, c: new Map(R.cables.filter(c => c.from && c.to).map(c => [c.from.key + '>' + c.to.key, [c.from.key, c.to.key, c.col]])), h: '' }; };
  const changes = () => { for (const i in R.mods) { const m = R.mods[i], o = was.k[i]; for (const j in m.k) if (o[j] !== m.k[j]) { o[j] = m.k[j]; const v = m.k[j]; if (typeof v === 'number') ev('set', i, j, Math.round(v * 1e4) / 1e4); if (!/^(px|py)$/.test(j)) busy = 1.6; } const p = was.at[i], x = m.tx ?? m.X, y = m.ty ?? m.Y; if (Math.abs(p[0] - x) + Math.abs(p[1] - y) > 1e-4) { p[0] = x; p[1] = y; ev('move', i, mm(x), mm(y)); } }
    const c = new Map(R.cables.filter(q => q.from && q.to).map(q => [q.from.key + '>' + q.to.key, [q.from.key, q.to.key, q.col]])); for (const [i, w] of was.c) if (!c.has(i)) ev('unplug', w[0], w[1]); for (const [i, w] of c) if (!was.c.has(i)) { ev('plug', ...w); busy = 2.4; } was.c = c;
    const h = space.holding(), sig = h ? h.kind + ' ' + h.id : ''; if (sig !== was.h) { if (was.h) ev('drop', ...was.h.split(' ')); if (h) ev('take', h.kind, h.id); was.h = sig; } return h; };
  /* the module nearest to the line of sight */
  const gaze = () => { let best = null, m1 = .955; for (const i in R.mods) { const m = R.mods[i]; if (m.f.own) a.set(m.hp * R.HP * R.MM / 2, -.23, 0); else a.set(0, 0, 0); a.applyMatrix4(m.f.M); b.copy(a).sub(hp); const L = b.length(), c = b.dot(d) / L; if (L < 4 && c > m1) { m1 = c; best = m; s.copy(a); } } return best; };
  const spring = (p, v, to, w, dt) => { const f = Math.exp(-w * dt); a.copy(p).sub(to); b.copy(v).addScaledVector(a, w).multiplyScalar(dt); p.copy(to).add(a.add(b).multiplyScalar(f)); v.sub(b.multiplyScalar(w)).multiplyScalar(f); };
  /* he stands behind one shoulder, and looks past you at what matters: what you hold, then what you have just touched, then what you look at. He changes shoulder when your hand hides behind your head; he comes near for fine work, and backs away when you ride */
  const follow = (dt, h, seen, first) => { busy = Math.max(0, busy - dt); const x = along(); ride += (Math.abs(x - seat0) / Math.max(dt, .001) - ride) * Math.min(1, dt * 3); seat0 = x;
    r.crossVectors(d, up).normalize(); if (h && h.p) { sub.copy(h.p); last.copy(h.p); } else if (busy > 0) sub.copy(last); else if (seen) sub.copy(s).lerp(want.copy(hp).addScaledVector(d, 1.3), .4); else sub.copy(hp).addScaledVector(d, 1.4);
    const off = b.copy(sub).sub(hp).dot(r); cam.since += dt; if (cam.since > 3.5 && Math.abs(off) > .22 && Math.sign(off) !== cam.side) { cam.side = Math.sign(off); cam.since = 0; ev('shoulder', cam.side); }
    const shot = ride > .35 ? 'travelling' : h && h.kind === 'cable' ? 'cable' : h || busy > 0 ? 'main' : 'large', [back, wide, high, fov] = { travelling: [1.15, .5, .3, 56], cable: [.72, .42, .2, 48], main: [.52, .36, .17, 36], large: [.95, .5, .32, 52] }[shot]; if (shot !== cam.shot) { cam.shot = shot; ev('shot', shot); }
    want.copy(d); want.y *= .35; want.normalize(); want.multiplyScalar(-back).add(hp).addScaledVector(r, cam.side * wide); want.y += high; if (first) { cam.p.copy(want); cam.to.copy(sub); cam.v.set(0, 0, 0); cam.tv.set(0, 0, 0); cam.fov = fov; } else { spring(cam.p, cam.v, want, 2.2, dt); spring(cam.to, cam.tv, sub, 3.4, dt); cam.fov += (fov - cam.fov) * Math.min(1, dt * 1.1); } };
  const pose = o => { if (!o) return [0, 0, 0, 0, 0, 0, 0]; if (o.isVector3) return [mm(o.x), mm(o.y), mm(o.z), 0, 0, 0, 10000]; o.matrixWorld.decompose(a, q, b); return [mm(a.x), mm(a.y), mm(a.z), qq(q.x), qq(q.y), qq(q.z), qq(q.w)]; };
  const store = () => { const bit = { id, n: n++, f: F, e: E }, head = film.head, ms = Math.round(now); F = []; E = []; saving = saving.then(() => run(['films', 'bits'], 'readwrite', (f, b) => { f.put({ id, ms, head }); b.put(bit); })).catch(e => console.warn('film', e)); return saving; };
  const film = { get on() { return on; }, get ms() { return now; }, cam, head: null,
    start() { if (on) return; id = Date.now(); n = 0; F = []; E = []; now = next = cut = 0; t0 = performance.now(); film.head = { film: 1, made: new Date(id).toISOString(), fps: FPS, units: { length: 'mm', turn: 'quaternion x 10000', time: 'ms', fov: 'degrees x 10' }, version: film.version, start: space.patchNow(), rows: ROWS }; was = look(); eye = ''; busy = 0; seat0 = along(); ride = 0; on = true; cam.shot = ''; cam.since = 9; tell(true); film.first = true; },
    async stop(save = true) { if (!on) return 0; on = false; tell(false); await store(); if (save) await films.save(id).catch(() => {}); return id; },
    toggle() { return on ? film.stop() : film.start(); },
    step() { if (!on) return; now = performance.now() - t0; if (now < next) return; const dt = Math.min(.1, (now - next + 1000 / FPS) / 1000); next = Math.max(next + 1000 / FPS, now - 1000 / FPS); camera.updateWorldMatrix(true, false); camera.matrixWorld.decompose(hp, hq, a); d.set(0, 0, -1).applyQuaternion(hq); const h = changes(), g = gaze(), name = g ? g.id : ''; if (name !== eye) { eye = name; if (name) ev('look', name); } follow(dt, h, g, film.first); film.first = false;
      const H = hands(), of = side => { const o = H.find(q => q.side === side); return o && o.o; }, L = of('left'), Rr = of('right') || (H.length ? null : point()); F.push([Math.round(now), ...pose(camera), ...pose(L), ...pose(Rr), mm(along()), mm(cam.p.x), mm(cam.p.y), mm(cam.p.z), mm(cam.to.x), mm(cam.to.y), mm(cam.to.z), Math.round(cam.fov * 10)]); if (now - cut > 10000) { cut = now; store(); } if (now > LONGEST) film.stop(); } };
  return film; }

/* the button of the seat: a lamp and a word; red while he films */
export const filmPlate = THREE => { const c = document.createElement('canvas'); c.width = 512; c.height = 166; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const paint = on => { const g = c.getContext('2d'); g.fillStyle = on ? '#a51d1d' : '#23262b'; g.fillRect(0, 0, 512, 166); g.fillStyle = on ? '#fff' : '#ff4b3e'; g.beginPath(); on ? g.rect(48, 57, 52, 52) : g.arc(74, 83, 30, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '800 78px "Avenir Next", "Helvetica Neue", Arial, sans-serif'; g.fillText(on ? 'ARRÊTER' : 'FILMER', 132, 87, 350); t.needsUpdate = true; }; paint(false); return { t, paint }; };
