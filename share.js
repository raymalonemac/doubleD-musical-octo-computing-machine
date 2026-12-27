/* ---------------------------------------------------------------------------
   PLAYED BY ONE, HEARD BY ALL (VR Lab, Dec 27, 2026). The first one in the
   back room is the master: his cables, faders, keys and modules go to the
   others, who see them move and hear the same patch, made by their own rack.
   VR Lab says who is master and carries the words (ctx.led, ctx.alone, ctx.act).

     as he plays   twenty times a second at most, only what has changed:
                   act 'rack' [[ 's', module, name, value ] | [ 'c', out, in, colour ] | [ 'u', out, in ] | [ 'm', module, x, y ], ...]
     the whole     snapshot() { g, d }: g names a patch loaded whole, d is the
                   kept patch; the relay keeps the last one for who comes later
   What comes in may come from anybody: names are looked up, numbers are held
   within what a hand can do.
   Who listens gets his own patch back when he leaves, or when he goes to his
   own room: the button TA SALLE, by the switch of the lamps (ctx.ownRoom).
   --------------------------------------------------------------------------- */
const num = v => typeof v === 'number' && isFinite(v), own = Object.hasOwn, clip = (v, a, b) => Math.max(a, Math.min(b, v)), r4 = v => Math.round(v * 1e4) / 1e4;
export function makeShare({ space, ctx }) {
  const R = space._rack; let was = null, next = 0, wholeAt = 0, g = '', got = '', mine = null, away = 0; const some = () => Math.random().toString(36).slice(2, 10);
  const plugs = () => new Map(R.cables.filter(c => c.from && c.to).map(c => [c.from.key + '>' + c.to.key, [c.from.key, c.to.key, c.col]])), at = m => [m.tx ?? m.X, m.ty ?? m.Y];
  const look = () => { const k = {}, p = {}; for (const i in R.mods) { k[i] = { ...R.mods[i].k }; p[i] = at(R.mods[i]); } return { k, p, c: plugs() }; };
  const whole = () => { wholeAt = 0; dispatchEvent(new CustomEvent('vrlab:state')); };
  const changes = () => { const L = []; for (const i in R.mods) { const m = R.mods[i], o = was.k[i], p = was.p[i], [x, y] = at(m); for (const j in m.k) if (o[j] !== m.k[j]) { o[j] = m.k[j]; if (num(m.k[j]) && j !== 'mine') L.push(['s', i, j, r4(m.k[j])]); } if (Math.abs(p[0] - x) + Math.abs(p[1] - y) > 1e-4) { p[0] = x; p[1] = y; L.push(['m', i, r4(x), r4(y)]); } } const c = plugs(); for (const [n, w] of was.c) if (!c.has(n)) L.push(['u', w[0], w[1]]); for (const [n, w] of c) if (!was.c.has(n)) L.push(['c', ...w]); was.c = c; return L; };
  /* a value that a hand could have set */
  const set = (m, j, v) => { if (!num(v) || j === 'mine' || !(own(m.k, j) || ['seed', 'key', 'latch'].includes(j))) return; if (j === 'skin' && m.M.skins) return m.wear(clip(Math.round(v), 0, m.M.skins.length - 1)); m.k[j] = m.M.ctl.some(c => c[0] === j) || !Number.isInteger(v) ? clip(v, 0, 1) : clip(v, 0, 4e9); };
  const wired = (a, b) => R.cables.find(c => c.from && c.to && c.from.key === a && c.to.key === b), into = b => R.cables.find(c => c.to && c.to.key === b), dir = k => (R.jacks.find(j => j.key === k) || {}).dir;
  const plug = (a, b, col) => { if (wired(a, b) || dir(a) !== 'out' || dir(b) !== 'in') return; const o = into(b); if (o) R.gone(o); R.wire(a, b, /^#[0-9a-f]{6}$/i.test(col) ? col : null); };
  const leave = () => { was = null; g = got = ''; if (mine) { const d = mine; mine = null; space.patchSet(d); } }, lights = () => R.mods.scene && R.mods.scene.k;
  const lamps = o => { const m = R.mods.scene; if (!m || !o || typeof o !== 'object') return; for (const j in o) set(m, j, o[j]); R.tellAll(m); };
  return {
    /* every picture, the master's side */
    step() { if (!ctx.led) return; const own1 = lights() && lights().mine ? 1 : 0; if (own1 !== away) { away = own1; leave(); if (ctx.ownRoom) ctx.ownRoom(!!own1); } if (ctx.alone() || ctx.led()) { was = null; return; } const t = performance.now(); if (!was) { g ||= got || some(); was = look(); wholeAt = t + 300; return; } if (t < next) return; next = t + 50; const L = changes(); if (L.length > 150) { g = some(); return whole(); } if (L.length) { for (let i = 0; i < L.length; i += 50) ctx.act('rack', L.slice(i, i + 50)); wholeAt ||= t + 2500; } if (wholeAt && t > wholeAt) whole(); },
    snapshot: () => ({ g: g ||= got || some(), d: space.patchNow(), r: Object.fromEntries(Object.entries(lights() || {}).filter(([j, v]) => num(v) && j !== 'mine').map(([j, v]) => [j, r4(v)])) }),
    apply(v) { if (!ctx.led || !ctx.led() || !v || typeof v !== 'object' || !v.d) return; const id = String(v.g).slice(0, 12); if (id !== got) { mine ??= space.patchNow(); if (space.patchSet(v.d)) { got = id; g = ''; lamps(v.r); } return; } lamps(v.r);
      /* the same patch: only what was missed is put right */
      if (Array.isArray(v.d.c)) { const want = new Set(v.d.c.map(w => w[0] + '>' + w[1])); for (const c of R.cables.slice()) if (c.from && c.to && !want.has(c.from.key + '>' + c.to.key)) R.gone(c); for (const w of v.d.c) if (Array.isArray(w)) plug(w[0], w[1], w[2]); } for (const i in v.d.k || {}) if (own(R.mods, i)) { const m = R.mods[i]; let n = 0; for (const j in v.d.k[i]) if (m.k[j] !== v.d.k[i][j]) { set(m, j, v.d.k[i][j]); n = 1; } if (n) R.tellAll(m); } },
    follow(what, L) { if (what !== 'rack' || !ctx.led || !ctx.led() || !got || !Array.isArray(L)) return; const told = new Set(); for (const q of L.slice(0, 60)) { if (!Array.isArray(q)) continue; const m = own(R.mods, q[1]) && R.mods[q[1]]; if (q[0] === 's' && m) { set(m, String(q[2]), q[3]); told.add(m); } else if (q[0] === 'c') plug(q[1], q[2], q[3]); else if (q[0] === 'u') { const c = wired(q[1], q[2]); if (c) R.gone(c); } else if (q[0] === 'm' && m && num(q[2]) && num(q[3])) { m.tx = clip(q[2], -20, 20); m.ty = clip(q[3], -5, 5); R.going.add(m); } }
      for (const m of told) { if (m.M.far && !m.node) R.wake(m); R.tellAll(m); } },
    leave() { away = 0; if (lights()) { lights().mine = 0; R.tellAll(R.mods.scene); } leave(); },
    plays: o => /^(fader|jack|key|title)$/.test((o && o.userData && o.userData.kind) || '') && !(o.userData.q && o.userData.q.id === 'mine') }; }
