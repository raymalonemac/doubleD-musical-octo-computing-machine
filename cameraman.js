/* ---------------------------------------------------------------------------
   THE EYE OF THE CAMERAMAN. He works after the fact, with the whole film before
   him: he knows where the hand is going, and is already on his way when it
   starts. One take, never a cut.

     the lens     24 to 85 mm: wide to ride and to breathe, long for the fingers
     the move     he turns about you on an arm, so he never goes through you;
                  every shot also drifts a little, in, across, or up
     the frame    what matters sits on a third, your shoulder fills the other
                  side; in a ride there is more room ahead than behind
     the focus    on the fingers, then it travels to where the cable will land
     the touch    every curve is smoothed both ways in time, so nothing starts
                  or stops short, and nothing comes late; a breath, no shake

   direct(film) gives { rows, f, shots }: a line for each thirtieth of a second.
   --------------------------------------------------------------------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }, FPS = 30;
/* smoothed both ways: three boxes one after the other, near enough a bell; ends are held */
const soft = (A, sec) => { const r = Math.max(0, Math.round(sec * FPS)), n = A.length; if (!r || n < 3) return A; let X = A; for (let k = 0; k < 3; k++) { const Y = new Float64Array(n); let s = 0; for (let i = -r; i <= r; i++) s += X[clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { Y[i] = s / (2 * r + 1); s += X[Math.min(n - 1, i + r + 1)] - X[Math.max(0, i - r)]; } X = Y; } return X; };
const fovOf = mm => 2 * Math.atan(12 / mm) * 180 / Math.PI;   /* upright, for a frame 24 mm high */
/* az: how far round from right behind you; d: how far; up: above your eyes; mm: the lens; f: how open; on: how much he looks at the thing rather than at you and it together. Two of each: at the start of the shot, and at its end */
const SHOTS = {
  ouverture: { az: [58, 30], d: [2.3, 1.05], up: [.75, .24], mm: [26, 35], f: 4, on: [.3, .8] },
  epaule: { az: [34, 27], d: [.86, .74], up: [.2, .15], mm: [38, 42], f: 2.8, on: [.85, .95] },
  doigts: { az: [46, 58], d: [.6, .52], up: [.1, .02], mm: [58, 70], f: 1.8, on: [1, 1] },
  rasant: { az: [66, 50], d: [.62, .6], up: [-.12, .02], mm: [50, 55], f: 2, on: [1, 1] },
  cable: { az: [30, 42], d: [.72, .98], up: [.12, .34], mm: [45, 34], f: 2.8, on: [1, .9] },
  ride: { az: [40, 30], d: [1.25, 1.1], up: [-.05, .16], mm: [28, 30], f: 4, on: [.55, .6] },
  ecoute: { az: [26, 50], d: [1.02, 1.2], up: [.18, .4], mm: [35, 32], f: 3.2, on: [.7, .55] },
  profil: { az: [72, 86], d: [.95, .88], up: [.02, .06], mm: [50, 55], f: 2, on: [.35, .3] },
  fin: { az: [32, 62], d: [1, 2.5], up: [.24, .9], mm: [35, 25], f: 4, on: [.8, .3] } };

export function direct(film) {
  const col = Object.fromEntries(film.rows.map((n, i) => [n, i])), F = film.f; if (F.length < 2) return null; const n = Math.max(2, Math.ceil(film.ms / 1000 * FPS)), T = i => i / FPS * 1000;
  /* even steps in time, in metres */
  let at = 0; const at0 = [], raw = k => { const c = col[k], o = new Float64Array(n); let j = 0; for (let i = 0; i < n; i++) { const t = T(i); while (j < F.length - 2 && F[j + 1][0] < t) j++; const a = F[j], b = F[j + 1], u = clamp((t - a[0]) / Math.max(1, b[0] - a[0]), 0, 1); o[i] = mix(a[c], b[c], u) / 1000; } return o; };
  const H = ['hx', 'hy', 'hz'].map(raw), Q = ['hqx', 'hqy', 'hqz', 'hqw'].map(raw), seat = raw('seat'), G = [0, 1, 2].map(() => new Float64Array(n)), P = [0, 1, 2].map(() => new Float64Array(n)), hold = new Uint8Array(n);
  for (let i = 1; i < n; i++) if (Math.abs(seat[i] - seat[i - 1]) > 3) { const d = seat[i] - seat[i - 1]; for (let j = i; j < n; j++) seat[j] -= d; }   /* round the room and back to the start, or straight to another wall: not a ride */
  /* where you look, and what is held */
  const D = [0, 1, 2].map(() => new Float64Array(n)); for (let i = 0, j = 0; i < n; i++) { const [x, y, z, w] = Q.map(q => q[i] / 10), L = Math.hypot(x, y, z, w) || 1, X = x / L, Y = y / L, Z = z / L, W = w / L; D[0][i] = -2 * (X * Z + W * Y); D[1][i] = -2 * (Y * Z - W * X); D[2][i] = -(1 - 2 * (X * X + Y * Y)); while (j < F.length - 1 && F[j + 1][0] <= T(i)) j++; const a = F[j]; if (a[col.px] || a[col.py] || a[col.pz]) { hold[i] = 1; for (let k = 0; k < 3; k++) P[k][i] = a[col.px + k] / 1000; } for (let k = 0; k < 3; k++) G[k][i] = a[col.gx] || a[col.gy] || a[col.gz] ? a[col.gx + k] / 1000 : H[k][i] + D[k][i] * 1.4; }

  /* ---- what happens, as phrases: each begins before the gesture and ends after it ---- */
  const speed = soft(seat.map((v, i) => i ? Math.abs(v - seat[i - 1]) * FPS : 0), .4), W = [], put = (a, b, kind, p, rank) => W.push({ a: Math.max(0, a), b: Math.min(n, b), kind, p, rank });
  { let s = -1, kind = ''; const E = film.e; for (const q of E) { const i = Math.round(q[0] / 1000 * FPS); if (q[1] === 'take' && q[2] !== 'rail') { s = i; kind = q[2] === 'cable' ? 'cable' : q[2] === 'module' ? 'cable' : 'hand'; } else if (q[1] === 'drop' && s >= 0) { put(s - 27, i + (kind === 'cable' ? 42 : 30), kind, null, 2); s = -1; } else if (q[1] === 'plug' && q.length > 6) put(i - 20, i + 45, 'cable', q.slice(5, 8).map(v => v / 1000), 2); } if (s >= 0) put(s - 27, n, kind, null, 2); }
  { let a = -1; for (let i = 0; i <= n; i++) { const go = i < n && speed[i] > .22; if (go && a < 0) a = i; if (!go && a >= 0) { if (i - a > 18) put(a - 15, i + 12, 'ride', null, 1); a = -1; } } }
  const kindAt = new Array(n).fill(''), rank = new Uint8Array(n), fix = new Array(n).fill(null); for (const w of W) for (let i = w.a; i < w.b; i++) if (w.rank >= rank[i]) { rank[i] = w.rank; kindAt[i] = w.kind; if (w.p) fix[i] = w.p; }
  let cuts = []; for (let i = 0; i < n; i++) if (!i || kindAt[i] !== kindAt[i - 1]) cuts.push({ a: i, kind: kindAt[i] }); cuts.forEach((c, i) => { c.b = i + 1 < cuts.length ? cuts[i + 1].a : n; });
  /* nothing is shown for less than three seconds: a short phrase melts into its neighbour, gestures rather than rests */
  const weight = { cable: 4, hand: 3, ride: 2, '': 1 }; for (let turn = 0; turn < 9999 && cuts.length > 1; turn++) { let k = -1, m = 3 * FPS; cuts.forEach((c, i) => { if (c.b - c.a < m) { m = c.b - c.a; k = i; } }); if (k < 0) break; const c = cuts[k], l = cuts[k - 1], r = cuts[k + 1], to = !l ? r : !r ? l : weight[l.kind] > weight[r.kind] ? l : r; if (weight[c.kind] > weight[to.kind]) to.kind = c.kind; to.a = Math.min(to.a, c.a); to.b = Math.max(to.b, c.b); cuts.splice(k, 1); }
  cuts = cuts.filter((c, i) => { const l = cuts[i - 1]; if (l && !l.gone && l.kind === c.kind) { c.a = l.a; l.gone = 1; } return true; }).filter(c => !c.gone);
  /* long phrases are told in several shots of six to eleven seconds, and no two alike follow one another */
  const plan = [], POOL = { cable: ['cable', 'epaule', 'cable', 'rasant'], hand: ['doigts', 'epaule', 'rasant', 'profil'], ride: ['ride'], '': ['ecoute', 'profil', 'epaule'] }, used = { cable: 0, hand: 0, ride: 0, '': 0 }; for (const c of cuts) { const len = c.b - c.a, k = Math.max(1, Math.round(len / FPS / 8)); for (let i = 0; i < k; i++) { let s = POOL[c.kind][used[c.kind]++ % POOL[c.kind].length]; if (plan.length && plan[plan.length - 1].s === s && c.kind !== 'ride') s = POOL[c.kind][used[c.kind]++ % POOL[c.kind].length]; plan.push({ a: Math.round(c.a + len * i / k), b: Math.round(c.a + len * (i + 1) / k), s, kind: c.kind }); } }
  if (n > 9 * FPS) { const cap = Math.min(4.5 * FPS, n * .3); const head = plan[0], tail = plan[plan.length - 1]; if (head.b - head.a > cap * 1.6) { plan.unshift({ a: 0, b: Math.round(cap), s: 'ouverture', kind: '' }); head.a = Math.round(cap); } else head.s = 'ouverture'; if (tail.b - tail.a > cap * 1.6) { plan.push({ a: Math.round(tail.b - cap), b: tail.b, s: 'fin', kind: '' }); tail.b = Math.round(tail.b - cap); } else if (tail !== head) tail.s = 'fin'; }

  /* ---- what he looks at: in the hand, about to be in it, just let go, or under your eyes ---- */
  const S = [0, 1, 2].map(k => new Float64Array(n)); { const next = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1); for (let i = 0, p = -1; i < n; i++) { if (hold[i]) p = i; prev[i] = p; } for (let i = n - 1, p = -1; i >= 0; i--) { if (hold[i]) p = i; next[i] = p; }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) S[k][i] = hold[i] ? P[k][i] : fix[i] ? fix[i][k] : next[i] >= 0 && next[i] - i < 30 ? P[k][next[i]] : prev[i] >= 0 && i - prev[i] < 40 ? P[k][prev[i]] : G[k][i]; }
  const Sx = S.map(v => soft(v, .4)), Hx = H.map(v => soft(v, .45));
  /* which way you face, for him: from you to the thing, slowly; kept in one turn */
  const yaw = new Float64Array(n); for (let i = 0; i < n; i++) { let y = Math.atan2(Sx[0][i] - Hx[0][i], -(Sx[2][i] - Hx[2][i])); if (i) y = yaw[i - 1] + Math.atan2(Math.sin(y - yaw[i - 1]), Math.cos(y - yaw[i - 1])); yaw[i] = y; } const Y = soft(yaw, .9);
  /* the shoulder: the side where the hand does not hide what it does, for as long as he can */
  const lat = i => { const m = Math.min(n - 1, i); return (Sx[0][m] - H[0][m]) * Math.cos(Y[m]) + (Sx[2][m] - H[2][m]) * Math.sin(Y[m]) + (hold[m] ? 0 : .04) + Math.sign(seat[Math.min(n - 1, m + 30)] - seat[Math.max(0, m - 30)]) * .02; }; let side = 1, since = 0;
  for (const [k, q] of plan.entries()) { let s = 0; const before = side; for (let i = q.a; i < q.b; i += 5) s += lat(i); const own = s / Math.max(1, (q.b - q.a) / 5); if (q.kind === 'ride') { const go = seat[q.b - 1] - seat[q.a]; if (Math.abs(go) > .4) side = go > 0 ? -1 : 1; } else if (Math.abs(own) > .12) side = own > 0 ? -1 : 1; else if (k && q.kind === '' && k % 3 === 2) side = -side; if (k && side !== before && (q.a - since < 9 * FPS || q.b - q.a < 5 * FPS)) side = before; if (side !== before) since = q.a; q.side = side; }

  /* ---- the arm: his angle, how far, how high, the lens, all drifting, then smoothed so that one shot flows into the next ---- */
  const A = {}; for (const k of ['az', 'd', 'up', 'mm', 'f', 'on', 'side', 'lead']) A[k] = new Float64Array(n); for (const q of plan) { const s = SHOTS[q.s]; for (let i = q.a; i < q.b; i++) { const u = ease((i - q.a) / Math.max(1, q.b - q.a) * .9 + .05); for (const k of ['az', 'd', 'up', 'mm', 'on']) A[k][i] = mix(s[k][0], s[k][1], u); A.az[i] *= q.side; A.f[i] = s.f; A.side[i] = q.side; A.lead[i] = q.kind === 'ride' ? 1 : 0; } }
  for (const [k, s] of Object.entries({ az: 1.15, d: .7, up: .75, mm: .7, f: .5, on: .5, side: 1.2, lead: .8 })) A[k] = soft(A[k], s);
  const V = soft(seat.map((v, i) => i ? (v - seat[i - 1]) * FPS : 0), .7), C = [0, 1, 2].map(() => new Float64Array(n)), O = [0, 1, 2].map(() => new Float64Array(n));
  for (let i = 0; i < n; i++) { let a = Math.PI + Y[i] - A.az[i] * Math.PI / 180, d = A.d[i]; const cx = Math.cos(Y[i]), sx = Math.sin(Y[i]);
    /* never through your head, nor with your head before the lens */
    for (let k = 0; k < 14; k++) { const x = Hx[0][i] + Math.sin(a) * d, z = Hx[2][i] - Math.cos(a) * d, y = Hx[1][i] + A.up[i], vx = Sx[0][i] - x, vy = Sx[1][i] - y, vz = Sx[2][i] - z, L = Math.hypot(vx, vy, vz), t = clamp(((Hx[0][i] - x) * vx + (Hx[1][i] - y) * vy + (Hx[2][i] - z) * vz) / (L * L), 0, 1), near = Math.hypot(x + vx * t - Hx[0][i], y + vy * t - Hx[1][i], z + vz * t - Hx[2][i]); if (near > .19) break; a -= Math.sign(A.side[i] || 1) * .05; }
    C[0][i] = Hx[0][i] + Math.sin(a) * d - V[i] * cx * .25 * A.lead[i]; C[1][i] = clamp(Hx[1][i] + A.up[i], .35, 3); C[2][i] = Hx[2][i] - Math.cos(a) * d - V[i] * sx * .25 * A.lead[i];
    /* he looks at the thing, and at you too when the shot is about you; ahead of you in a ride */
    for (let k = 0; k < 3; k++) O[k][i] = mix(Hx[k][i] * .55 + Sx[k][i] * .45, Sx[k][i], A.on[i]); O[0][i] += clamp(V[i], -1.6, 1.6) * .5 * A.lead[i] * cx; O[2][i] += clamp(V[i], -1.6, 1.6) * .5 * A.lead[i] * sx; }
  const c = C.map(v => soft(v, .4)), o = O.map(v => soft(v, .5)), f = [], shots = plan.map(q => [Math.round(T(q.a)), q.s, q.side > 0 ? 'droite' : 'gauche']);
  const dist = new Float64Array(n); for (let i = 0; i < n; i++) dist[i] = Math.hypot(...[0, 1, 2].map(k => S[k][i] - c[k][i])); const focus = soft(dist, .22);
  for (let i = 0; i < n; i++) { const t = i / FPS, fov = fovOf(A.mm[i]), dx = o[0][i] - c[0][i], dy = o[1][i] - c[1][i], dz = o[2][i] - c[2][i], L = Math.hypot(dx, dz) || 1, L3 = Math.hypot(L, dy);
    /* on the third: he turns a little towards your shoulder, so that the thing stands on the other side of the frame; and a breath */
    const third = Math.tan(fov * Math.PI / 360) * L3 * .34 * clamp(A.side[i], -1, 1) * (1 - A.lead[i]), b = (Math.sin(t * .83) + Math.sin(t * 1.37 + 1) * .6) * .0022, b2 = (Math.sin(t * .71 + 2) + Math.sin(t * 1.61) * .5) * .0022, rx = -dz / L, rz = dx / L;
    const mm = v => Math.round(v * 1e4) / 10; f.push([mm(c[0][i] + rx * b), mm(c[1][i] + b2), mm(c[2][i] + rz * b), mm(o[0][i] + rx * (third * -1 + b * 1.6)), mm(o[1][i] - third * 0 + b2 * 1.4), mm(o[2][i] + rz * (third * -1 + b * 1.6)), Math.round(fov * 100) / 100, Math.round(focus[i] * 1000), Math.round(A.f[i] * 100) / 100, Math.round(clamp(-V[i] * A.lead[i] * .8, -1.4, 1.4) * 100) / 100]); }
  return { fps: FPS, rows: ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov', 'focus', 'f', 'roll'], units: 'mm; fov upright, degrees; focus mm; f the opening; roll degrees', shots, f };
}
