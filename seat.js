/* ---------------------------------------------------------------------------
   THE SEAT. It rolls on two rails along the whole wall. Whoever comes in with a
   headset is put on it, whether really sitting or standing: the eyes always
   come to EYE above the floor and AWAY from the wall, where the case, the desk
   and the machines are all in view and in reach of the hand's ray.
   On a flat screen only the rails are seen: the seat would stand in the way.
   --------------------------------------------------------------------------- */
import { exitTex } from './town-rooms.js';
import { filmPlate } from './film.js';
import { roomLight } from './photo.js';
import { HEADSET2 } from './lean.js';
export const EYE = 1.5, AWAY = 1.62;
const TOP = EYE - .8;   /* from the eyes of somebody who sits down to what they sit on */
export function makeSeat(THREE, scene, { z, min, max }) {
  const P = Math.PI, ENV = roomLight(THREE), std = o => new THREE.MeshStandardMaterial({ envMap: ENV, envMapIntensity: .7, ...o }), S = HEADSET2 ? 12 : 24;
  const steel = std({ color: '#aeb3b9', roughness: .26, metalness: 1 }), dark = std({ color: '#1d1f22', roughness: .45, metalness: .7 }), hide = std({ color: '#8a4a26', roughness: .52, envMapIntensity: .45 }), brass = std({ color: '#caa25a', roughness: .25, metalness: 1 });
  const fixed = new THREE.Group(), seat = new THREE.Group(), add = (to, g, m, x, y, zz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, zz); o.raycast = () => {}; o.receiveShadow = true; to.add(o); return o; };
  const a = min - .5, b = max + .5, mid = (a + b) / 2, len = b - a, Z = z + .04;
  /* the rails, on their sleepers, a stop at each end */
  for (const s of [-1, 1]) { add(fixed, new THREE.CapsuleGeometry(.017, len, 6, S).rotateZ(P / 2), steel, mid, .052, Z + s * .21); for (const x of [a + .08, b - .08]) add(fixed, new THREE.CapsuleGeometry(.03, .05, 6, S), brass, x, .085, Z + s * .21); }
  { const n = Math.round(len / .6), g = new THREE.CapsuleGeometry(.02, .5, 4, 10).rotateX(P / 2).scale(1.9, .8, 1), o = new THREE.InstancedMesh(g, dark, n + 1), m = new THREE.Matrix4(); for (let i = 0; i <= n; i++) o.setMatrixAt(i, m.makeTranslation(a + .05 + i * (len - .1) / n, .024, Z)); o.raycast = () => {}; o.frustumCulled = false; fixed.add(o); }
  /* a cushion: a rounded outline, blown up a little */
  const pad = (w, h, r, d, bev) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 6, curveSegments: 10 }).translate(0, 0, -d / 2); };
  const tube = (pts, r, m) => add(seat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), S * 2, r, 10), m, 0, 0, 0);
  /* the carriage and its four wheels */
  add(seat, pad(.44, .38, .07, .02, .008).rotateX(P / 2), dark, 0, .115, .04);
  const wheels = []; for (const x of [-.16, .16]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(x, .098, .04 + s * .21); seat.add(w); const g = new THREE.LatheGeometry([[0, -.016], [.034, -.016], [.029, -.006], [.029, .006], [.034, .016], [0, .016]].map(q => new THREE.Vector2(...q)), S).rotateX(P / 2); add(w, g, steel, 0, 0, 0); for (let i = 0; i < 3; i++) add(w, new THREE.SphereGeometry(.0045, 8, 6), brass, Math.cos(i * 2.09) * .017, Math.sin(i * 2.09) * .017, s * .016); wheels.push(w); }
  /* the column, a ring for the feet */
  add(seat, new THREE.LatheGeometry([[.12, 0], [.115, .012], [.05, .03], [.034, .06], [.034, .30], [.026, .31], [.026, TOP - .2], [.07, TOP - .185], [.09, TOP - .17]].map(q => new THREE.Vector2(...q)), S), steel, 0, .125, .04);
  tube([[0, .30, .02], [-.15, .29, -.08], [-.17, .28, -.24], [0, .28, -.29], [.17, .28, -.24], [.15, .29, -.08], [0, .30, .02]], .011, steel);
  /* leather */
  add(seat, pad(.40, .38, .10, .012, .024).rotateX(P / 2), hide, 0, TOP - .034, .04); add(seat, pad(.42, .40, .11, .004, .004).rotateX(P / 2), dark, 0, TOP - .076, .04);
  { const g = new THREE.SphereGeometry(1, S * 2, S), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = p.getZ(i), k = (x ** 4 + y ** 4 + q ** 4) ** -.25; p.setXYZ(i, x * k * .22, y * k * .14, q * k * .034 - (x * k * .22) ** 2 * 1.5); } g.computeVertexNormals(); const o = add(seat, g, hide, 0, TOP + .29, .29); o.rotation.x = .12; }
  tube([[0, TOP - .08, .1], [0, TOP - .09, .27], [0, TOP + .02, .325], [0, TOP + .27, .325]], .013, steel);
  { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.55)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); add(seat, new THREE.PlaneGeometry(.8, .8).rotateX(-P / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 0, .0165, .04); }
  /* the way out, always at your left hand: a lit plate on an arm of the seat */
  tube([[-.2, TOP - .07, .06], [-.36, TOP - .05, .02], [-.44, TOP + .08, -.12], [-.45, TOP + .16, -.2]], .011, steel); { const o = add(seat, pad(.2, .075, .02, .012, .006), dark, -.45, TOP + .2, -.215); o.rotation.set(-.55, .5, 0, 'YXZ'); }
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(.19, .064), new THREE.MeshBasicMaterial({ map: exitTex(THREE), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })); exit.position.set(-.45, TOP + .2, -.215); exit.rotation.set(-.55, .5, 0, 'YXZ'); exit.translateZ(.0135); seat.add(exit);
  /* the cameraman's button, under it */
  const tape = filmPlate(THREE), rec = new THREE.Mesh(new THREE.PlaneGeometry(.19, .064), new THREE.MeshBasicMaterial({ map: tape.t, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })); rec.position.set(-.45, TOP + .115, -.17); rec.rotation.copy(exit.rotation); { const o = add(seat, pad(.2, .075, .02, .012, .006), dark, -.45, TOP + .115, -.17); o.rotation.copy(exit.rotation); } rec.translateZ(.0135); seat.add(rec);
  scene.add(fixed, seat); seat.position.z = z; seat.visible = false;

  const st = { x: 0, v: 0, away: 0, wait: 0, off: new THREE.Vector3(), group: seat, exit, rec, tape }, h = new THREE.Vector3(), d = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  st.to = x => { const was = st.x; st.x = Math.max(min, Math.min(max, x)); if (st.x !== x) st.v = 0; seat.position.x = st.x; for (const w of wheels) w.rotation.z -= (st.x - was) / .029; return st.x; };
  /* where the head is now becomes the place on the seat, facing the wall */
  st.sit = (rig, camera) => { h.copy(camera.position); d.set(0, 0, -1).applyQuaternion(camera.quaternion); const yaw = Math.hypot(d.x, d.z) > .2 ? Math.atan2(-d.x, -d.z) : 0; rig.rotation.y = -yaw; h.applyAxisAngle(UP, -yaw); st.off.set(-h.x, EYE - h.y, z - h.z); st.away = 0; st.v = 0; };
  /* push: -1 … 1, how hard it is sent along; it starts and stops gently */
  st.step = (rig, camera, push, near, dt) => { if (st.wait && !--st.wait) st.sit(rig, camera); const want = push * 1.9; st.v += (want - st.v) * Math.min(1, dt * (want ? 4 : 6)); if (Math.abs(st.v) > .004) st.to(st.x + st.v * dt); else st.v = 0; st.away = Math.max(-.35, Math.min(.6, st.away + near * dt * .7)); seat.position.z = z + st.away; rig.position.set(st.x + st.off.x, st.off.y, st.off.z + st.away); };
  return st; }
