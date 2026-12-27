/* ---------------------------------------------------------------------------
   THE RACK, INSIDE VR LAB. The back room of the pub loads this file from this
   site, so what is published here is what is played there: there is no copy.
   VR Lab brings its picture, its hands, its one audio context, its languages
   (lang.js) and its mute key (room-radio.js) — see its import map.
   Names VR Lab counts on: mountInLab(ctx), and in what it returns: group,
   console, update, arm, allOff, wall, holds, patchNow, patchSet, seat, stick,
   alsoGrab / alsoAim / alsoEnd, snapshot / apply / follow / plays (share.js). Do not rename them.
   --------------------------------------------------------------------------- */
import { mount } from './rack-vr.js';
import { makeSeat } from './seat.js';
import { makeFilm } from './film.js';
import { makeShare } from './share.js';
import { VERSION } from './version.js';
import { MODULES } from './rack-modules.js';
export { VERSION };

/* ctx: VR Lab's usual, and hands: [{ ctl, ray }], ac: () => its audio context */
export function mountInLab(ctx) {
  if (ctx.ownRoom) MODULES.scene.withRoom();
  const { THREE, camera, renderer } = ctx, rig = camera.parent, s = mount(ctx), inVR = () => renderer.xr.isPresenting, begin = s.arm, seat = makeSeat(THREE, s.group, { round: s.round });
  s.group.visible = false; s.wireLights(s.group);
  const plate = seat.exit, hit = plate.raycast; plate.userData = { hover: 0, onSelect: ctx.leave }; plate.raycast = (...a) => { if (inVR() && open) hit.apply(plate, a); }; s.console.push(plate); const rec = seat.rec, hit2 = rec.raycast; rec.userData = { hover: 0, onSelect: () => film.toggle() }; rec.raycast = (...a) => { if (inVR() && open) hit2.apply(rec, a); }; s.console.push(rec);
  let open = false, was = false, push = 0, near = 0; const M = new THREE.Matrix4(), hands = ctx.hands || [], step = s.update, moving = new Set();
  const point = h => { const c = h.ctl; if (!c) return; if (!moving.has(c)) { moving.add(c); s.movers.push(c); } M.extractRotation(c.matrixWorld); h.ray.roll = -Math.asin(Math.max(-1, Math.min(1, M.elements[1]))); h.ray.reach = -c.position.z; };
  const film = makeFilm({ THREE, camera, space: s, hands: () => inVR() ? (ctx.hands || []).map((h, i) => ({ side: i ? 'right' : 'left', o: h.ctl })).filter(h => h.o) : [], along: () => ctx.slide ? ctx.slide(0) : seat.x, tell: on => seat.tape.paint(on) }); film.version = VERSION; const share = makeShare({ space: s, ctx });
  Object.assign(s, { seat, film, seats: [], ownDoor: true, snapshot: share.snapshot, apply: share.apply, follow: share.follow, plays: share.plays,
    stick(sx, sy, again, side, next) { if (next && !s.nx) seat.wall(1); if (side === 'right') s.nx = next; if (Math.abs(sx) > .15 && Math.abs(sx) > Math.abs(sy) * .6) push += Math.sign(sx) * sx * sx; if (Math.abs(sy) > .25 && Math.abs(sy) > Math.abs(sx)) near += sy; const k = 'k' + side; if (again && !s[k]) seat.sit(rig, camera); s[k] = again; },
    update(t, dt, hov) { const vr = inVR(); if (vr && open) { if (!was) { seat.to(0); seat.v = 0; seat.wait = 10; } for (const h of hands) point(h); seat.step(rig, camera, Math.max(-1, Math.min(1, push)), near, dt); } was = vr && open; seat.group.visible = vr; push = near = 0; step(t, dt, hov); film.step(); if (open) share.step(); },
    async arm() { open = true; was = false; begin(); }, allOff() { if (film.on) film.stop(); open = false; was = false; share.leave(); rig.position.y = 0; s.disarm(); } });
  return s; }
