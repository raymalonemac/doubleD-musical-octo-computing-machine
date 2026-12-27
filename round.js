/* ---------------------------------------------------------------------------
   THE ROOM UNROLLED. The rack goes round the four walls, but everything that
   moves modules about counts along one straight line, as if the walls were laid
   out flat: X in metres, the first wall round nought, then the right-hand wall,
   the one behind, the left-hand one, then the door, and round again.
     pose(X)          where that is: { x, z, ry }, on the face of the cases
     stand(X, d)      where to stand, d from it, and which way to turn (yaw)
     wrap(X)          the same place, counted within one turn
   --------------------------------------------------------------------------- */
export const PITCH = 60 * 5.08 * .0036 + .026, FIRST = 3, WALLS = [[0, 8], [8, 12], [12, 20], [20, 24]], TURN = 25 * PITCH, LEFT = -(FIRST + .5) * PITCH;
export const wrap = X => ((X - LEFT) % TURN + TURN) % TURN + LEFT;
export function round(hw, hd) { const P = Math.PI, OFF = .3, MIDZ = .55, W = WALLS.map(([a, b], i) => ({ i, a, b, X: ((a + b - 1) / 2 - FIRST) * PITCH, half: (b - a) / 2 * PITCH, ry: [0, -P / 2, P, P / 2][i], o: i === 0 ? [.5 * PITCH, -hd + OFF] : i === 1 ? [hw - OFF, MIDZ] : i === 2 ? [0, hd - OFF] : [-hw + OFF, MIDZ], t: [[1, 0], [0, 1], [-1, 0], [0, -1]][i], n: [[0, 1], [-1, 0], [0, -1], [1, 0]][i] }));
  const caseAt = X => Math.max(0, Math.min(23, Math.round(X / PITCH + FIRST))), wallAt = X => W.find(w => caseAt(X) < w.b), on = (w, X, d = 0) => ({ x: w.o[0] + w.t[0] * (X - w.X) + w.n[0] * d, z: w.o[1] + w.t[1] * (X - w.X) + w.n[1] * d, ry: w.ry, w }), pose = (X, d = 0) => on(wallAt(X), X, d);
  /* from the middle of a wall's last case to the middle of the next wall's first, one turns. near: on the track of the seat, which keeps to the middle of the room */
  const stand = (X, d, near) => { X = wrap(X); const at = (w, X) => { const q = on(w, X, d); if (near) { q.x = Math.max(-4.88, Math.min(4.88, q.x)); q.z = Math.max(-1.38, Math.min(1.38, q.z)); const t = on(w, X); q.yaw = Math.atan2(-(t.x - q.x), -(t.z - q.z)); } else q.yaw = w.ry; return q; }; const k = X / PITCH + FIRST; for (const w of W) { const nx = W[(w.i + 1) % 4], lo = w.a, hi = w.b - 1, to = w.i === 3 ? 25 : nx.a; if (k >= lo && k <= hi) return at(w, X); if (k > hi && k < to) { const u = (k - hi) / (to - hi), s = u * u * (3 - 2 * u), a = at(w, (hi - FIRST) * PITCH), b = at(nx, (nx.a - FIRST) * PITCH), dy = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)); return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, yaw: a.yaw + dy * s, w }; } } const u = k + 1, a = at(W[3], (23 - FIRST) * PITCH), b = at(W[0], -FIRST * PITCH), v = (k + 2) / 2, s = v * v * (3 - 2 * v), dy = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)); return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s, yaw: a.yaw + dy * s, w: W[0] }; };
  /* where a ray meets a wall, d before its cases */
  const meet = (o, r, d) => { let best = null, bt = 1e9; for (const w of W) { const den = r.x * w.n[0] + r.z * w.n[1]; if (den > -.02) continue; const t = ((w.o[0] + w.n[0] * d - o.x) * w.n[0] + (w.o[1] + w.n[1] * d - o.z) * w.n[1]) / den; if (t <= 0 || t >= bt) continue; const X = (o.x + r.x * t - w.o[0]) * w.t[0] + (o.z + r.z * t - w.o[1]) * w.t[1]; if (Math.abs(X) > w.half + .5) continue; bt = t; best = { x: Math.max(-w.half, Math.min(w.half, X)) + w.X, y: o.y + r.y * t, w }; } return best; };
  return { W, pose, on, stand, wallAt, caseAt, meet, wrap }; }
