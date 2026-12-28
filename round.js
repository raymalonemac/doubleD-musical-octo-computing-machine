/* ---------------------------------------------------------------------------
   THE ROOM UNROLLED. Eight walls, all alike, four cases wide each. Everything
   that moves modules about counts along one straight line, as if the walls were
   laid out flat: X in metres, nought in the middle of the wall in front, then
   the next one to the right, and so on round to the wall of the door.
     pose(X)          where that is: { x, z, ry }, on the face of the cases
     stand(X, d)      where to stand, d from it, and which way to turn (yaw)
     wrap(X)          the same place, counted within one turn
   The cases, twenty-four, begin beside the door: two there, four in front, and
   so on; MID is the number of the one that would stand in the very middle.
   --------------------------------------------------------------------------- */
export const PITCH = 60 * 5.08 * .0036 + .026, MID = 3.5, SIDES = 8, WIDE = 4, TURN = SIDES * WIDE * PITCH, LEFT = -6 * PITCH;
export const wrap = X => ((X - LEFT) % TURN + TURN) % TURN + LEFT;
/* A: from the middle of the room to a wall */
export function round(A) { const P = Math.PI, OFF = .3, SIDE = WIDE * PITCH;
  const W = Array.from({ length: SIDES }, (_, i) => { const ry = -i * P * 2 / SIDES, n = [Math.sin(ry), Math.cos(ry)], t = [Math.cos(ry), -Math.sin(ry)], a = (i === 7 ? -1 : i) * 4 + 2; return { i, a: Math.min(24, Math.max(0, a)), b: Math.min(24, Math.max(0, a + 4)), X: (i === 7 ? -1 : i) * SIDE, half: SIDE / 2, ry: Math.atan2(Math.sin(ry), Math.cos(ry)), o: [-n[0] * (A - OFF), -n[1] * (A - OFF)], t, n }; });
  const caseAt = X => Math.max(0, Math.min(23, Math.round(X / PITCH + MID))), wallAt = X => W[((Math.round(wrap(X) / SIDE) % SIDES) + SIDES) % SIDES], on = (w, X, d = 0) => ({ x: w.o[0] + w.t[0] * (X - w.X) + w.n[0] * d, z: w.o[1] + w.t[1] * (X - w.X) + w.n[1] * d, ry: w.ry, w }), pose = (X, d = 0) => on(wallAt(X), X, d);
  /* from the middle of a wall's last case to the middle of the next wall's first, one turns */
  const stand = (X, d) => { X = wrap(X); const w = wallAt(X), k = (X - w.X) / PITCH, H = WIDE / 2 - .5, at = (w, k) => { const q = on(w, w.X + k * PITCH, d); q.yaw = w.ry; return q; }; if (Math.abs(k) <= H) return at(w, k); const s = Math.sign(k), nx = W[(w.i + s + SIDES) % SIDES], u = Math.abs(k) - H, e = u * u * (3 - 2 * u), a = at(w, s * H), b = at(nx, -s * H), dy = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)); return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: a.yaw + dy * e, w }; };
  /* where a ray meets a wall, d before its cases */
  const meet = (o, r, d) => { let best = null, bt = 1e9; for (const w of W) { const den = r.x * w.n[0] + r.z * w.n[1]; if (den > -.02) continue; const t = ((w.o[0] + w.n[0] * d - o.x) * w.n[0] + (w.o[1] + w.n[1] * d - o.z) * w.n[1]) / den; if (t <= 0 || t >= bt) continue; const X = (o.x + r.x * t - w.o[0]) * w.t[0] + (o.z + r.z * t - w.o[1]) * w.t[1]; if (Math.abs(X) > w.half + .5) continue; bt = t; best = { x: Math.max(-w.half, Math.min(w.half, X)) + w.X, y: o.y + r.y * t, w }; } return best; };
  return { W, pose, on, stand, wallAt, caseAt, meet, wrap }; }
