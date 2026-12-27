# The musician of the film: made and moved here by Blender, over nothing (a clear background and its own shadow).
# The room and the rack are filmed elsewhere (atelier-render.js), with the same camera, and the two are laid together
# before the light is developed.   Blender -b -P musicien.py -- poses.json out width height samples
import bpy, json, math, os, sys, warnings; warnings.simplefilter('ignore')
from mathutils import Matrix, Quaternion, Vector as V
A = sys.argv[sys.argv.index('--') + 1:]; D = json.load(open(A[0])); OUT, W, H, SPP = A[1], int(A[2]), int(A[3]), int(A[4]); HERE = os.path.dirname(os.path.abspath(__file__)); PI = math.pi
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; COL = S.collection
root = bpy.data.objects.new('monde', None); root.rotation_euler = (PI / 2, 0, 0); COL.objects.link(root)   # inside it, y is up, as in the rack

def mat(name, color, rough, metal=0, coat=0, emit=0, trans=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); s = lambda k, v: b.inputs[k].__setattr__('default_value', v) if k in b.inputs else None
    c = [((x / 255 + .055) / 1.055) ** 2.4 for x in color]; s('Base Color', (*c, 1)); s('Roughness', rough); s('Metallic', metal); s('Coat Weight', coat); s('Coat Roughness', .06)
    if emit: s('Emission Color', (*c, 1)); s('Emission Strength', emit)
    return m
SHELL, DARK, GLASS, BRASS, TEAL, HIDE, STEEL = mat('porcelaine', (226, 222, 214), .34, 0, .9), mat('joint', (24, 26, 30), .55), mat('verre', (6, 9, 13), .04, 0, 1), mat('laiton', (198, 152, 84), .22, 1), mat('lueur', (60, 235, 215), .4, 0, 0, 5), mat('cuir', (120, 62, 34), .5, 0, .15), mat('acier', (150, 154, 160), .28, 1)

def mesh(name, verts, faces, m, bevel=0):
    d = bpy.data.meshes.new(name); d.from_pydata(verts, [], faces); d.update(); d.validate()
    for p in d.polygons: p.use_smooth = True
    d.materials.append(m); o = bpy.data.objects.new(name, d); COL.objects.link(o); o.parent = root; o.rotation_mode = 'QUATERNION'; return o
def lathe(name, prof, m, sx=1, sz=1, n=64):   # prof: (radius, height), from the bottom up
    v = [(r * math.cos(2 * PI * k / n) * sx, y, r * math.sin(2 * PI * k / n) * sz) for r, y in prof for k in range(n)]
    f = [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(len(prof) - 1) for k in range(n)]
    f += [tuple(range(n)), tuple(reversed(range((len(prof) - 1) * n, len(prof) * n)))]; return mesh(name, v, f, m)
def curve(pts, n=10):   # a soft line through the points of a profile
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for k in range(n):
            t = k / n; out.append(tuple(.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in (0, 1)))
    return [(max(.0004, r), y) for r, y in out + [pts[-1]]]
def limb(name, r0, r1, L, m, bulge=.12, gap=.0):   # a shell round a bone that goes up y, from 0 to L, soft at both ends
    a, b = gap, L - gap; mid = (r0 + r1) / 2 * (1 + bulge); return lathe(name, curve([(.0004, a), (r0 * .72, a + r0 * .12), (r0, a + r0 * .55), (mid, (a + b) / 2), (r1, b - r1 * .55), (r1 * .72, b - r1 * .12), (.0004, b)]), m)
def pebble(name, x, y, z, p, m, n=56, keep=None):   # between a ball (p 2) and a box (p large)
    v, f, N = [], [], n // 2
    for i in range(N + 1):
        for k in range(n):
            a, b = PI * i / N, 2 * PI * k / n; d = V((math.sin(a) * math.cos(b), math.cos(a), math.sin(a) * math.sin(b))); q = (abs(d.x) ** p + abs(d.y) ** p + abs(d.z) ** p) ** (-1 / p); v.append((d.x * q * x, d.y * q * y, d.z * q * z))
    for i in range(N):
        for k in range(n):
            q = (i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k)
            if not keep or all(keep(V(v[j])) for j in q): f.append(q)
    return mesh(name, v, f, m)
def ring(name, R, r, m, n=72, arc=2 * PI, start=0):
    K = 20; full = arc > 6.28; N = n if full else n + 1; v = [((R + r * math.cos(2 * PI * k / K)) * math.cos(start + arc * i / n), (R + r * math.cos(2 * PI * k / K)) * math.sin(start + arc * i / n), r * math.sin(2 * PI * k / K)) for i in range(N) for k in range(K)]
    return mesh(name, v, [(i * K + k, ((i + 1) % N) * K + k, ((i + 1) % N) * K + (k + 1) % K, i * K + (k + 1) % K) for i in range(n) for k in range(K)], m)
def under(o, p, loc=(0, 0, 0), rot=None):
    o.parent = p; o.location = loc; o.rotation_quaternion = rot or Quaternion(); return o
def smooth(o, th=.0025, lv=1):
    if th: q = o.modifiers.new('ep', 'SOLIDIFY'); q.thickness = th; q.offset = 1
    q = o.modifiers.new('sub', 'SUBSURF'); q.levels = 0; q.render_levels = lv; return o
QX, QY, QZ = (lambda a, ax=ax: Quaternion(ax, a) for ax in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))

# ---- the body: porcelain over dark joints, a visor that mirrors the rack, headphones. It is nobody
head = smooth(pebble('tete', .083, .118, .104, 2.35, SHELL), 0)
under(smooth(pebble('visiere', .0855, .1215, .1075, 2.35, GLASS, 96, lambda q: q.z < -.028 and -.052 < q.y < .062), .0016), head)
for y in (-.055, .065): under(pebble('filet', .0862, .122, .1082, 2.35, BRASS, 160, lambda q, y=y: q.z < -.022 and abs(q.y - y) < .0026), head)
for e in (-1, 1):
    under(lathe('ecouteur', curve([(.0004, 0), (.03, 0), (.0365, .006), (.0365, .016), (.029, .023), (.0004, .025)], 6), DARK), head, (e * .078, -.004, .012), QZ(-e * PI / 2))
    under(ring('anneau', .0265, .0016, TEAL), head, (e * .1025, -.004, .012), QY(PI / 2)); under(lathe('dos', [(.0004, 0), (.024, 0), (.024, .0035), (.0004, .004)], SHELL), head, (e * .101, -.004, .012), QZ(-e * PI / 2))
band = under(ring('arceau', .118, .0068, DARK, 72, PI * .94, PI * .03), head, (0, .012, .012)); band.scale = (.86, 1.02, 1.6)
neck = lathe('cou', curve([(.047, 0), (.041, .012), (.046, .02), (.0385, .032), (.0435, .04), (.0365, .052), (.0415, .06), (.036, .074), (.041, .1)], 6), DARK)
chest = lathe('buste', curve([(.0004, -.37), (.074, -.368), (.103, -.35), (.118, -.27), (.146, -.15), (.156, -.08), (.138, -.028), (.084, .0), (.05, .008), (.0004, .009)], 12), SHELL, 1.1, .74, 96)
under(ring('col', .049, .0045, BRASS), chest, (0, .008, 0), QX(PI / 2)); under(pebble('cartouche', .024, .024, .006, 2, DARK), chest, (0, -.13, -.114), QX(-.1)); under(ring('coeur', .0165, .0018, TEAL), chest, (0, -.13, -.1205), QX(-.1))
waist = lathe('taille', curve([(.092, 0), (.08, .02), (.088, .035), (.077, .055), (.084, .07), (.074, .09), (.082, .105), (.074, .13)], 6), DARK, 1.1, .8)
pelvis = pebble('bassin', .142, .082, .118, 3, SHELL)
SH, UP, FO, TH, SN = .182, .285, .25, .41, .40
arms = []
for e in (-1, 1):
    j = pebble('epaule', .05, .05, .05, 2, DARK); cap = under(smooth(pebble('epauliere', .059, .057, .06, 2.2, SHELL, 64, lambda q: q.y > -.012), .003), j)
    u = limb('bras', .042, .035, UP, SHELL, .06, .03); el = pebble('coude', .036, .036, .036, 2, DARK); [under(lathe('vis', [(.0004, 0), (.017, 0), (.0155, .004), (.0004, .0045)], BRASS), el, (s * .033, 0, 0), QZ(-s * PI / 2)) for s in (-1, 1)]
    f = limb('avantbras', .037, .027, FO, SHELL, .16, .026); under(ring('bracelet', .0262, .003, BRASS), f, (0, FO - .024, 0), QX(PI / 2)); w = pebble('poignet', .025, .025, .025, 2, DARK)
    # the hand looks along -z, its palm turned in; thumb above
    hand = pebble('paume', .0185, .040, .046, 3.2, SHELL); fing = []
    for i, (y, L, thick) in enumerate([(.029, .044, .0092), (.0098, .049, .0096), (-.0098, .045, .0092), (-.028, .036, .0084)]):
        p, ch = hand, []
        for s, (l, t) in enumerate([(L, 1), (L * .62, .93), (L * .52, .86)]):
            seg = limb('doigt', thick * t, thick * t * .92, l, SHELL if s else SHELL, .02, .0012); under(seg, p, (0, y, -.043) if s == 0 else (0, prev, 0), QX(-PI / 2) if s == 0 else Quaternion()); under(pebble('phal', thick * .8, thick * .8, thick * .8, 2, DARK, 20), seg); ch.append(seg); p, prev = seg, l
        fing.append(ch)
    t1 = under(limb('pouce', .0115, .0105, .042, SHELL, .05, .001), hand, (-e * .012, .026, -.002), QX(-PI / 2 + .75) @ QZ(e * .32)); under(limb('pouce2', .0102, .0088, .034, SHELL, .04, .001), t1, (0, .042, 0), QX(-.32))
    arms.append(dict(e=e, j=j, u=u, el=el, f=f, w=w, hand=hand, fing=fing))
legs = []
for e in (-1, 1): legs.append(dict(e=e, h=pebble('hanche', .06, .06, .06, 2, DARK), t=limb('cuisse', .072, .054, TH, SHELL, .08, .03), k=pebble('genou', .05, .05, .05, 2, DARK), s=limb('tibia', .05, .036, SN, SHELL, .16, .03), f=pebble('pied', .042, .032, .112, 2.9, SHELL)))
# the seat, the same as the one that rolls on the rail
seat = bpy.data.objects.new('siege', None); COL.objects.link(seat); seat.parent = root; seat.rotation_mode = 'QUATERNION'; TOP = .7
under(pebble('assise', .222, .036, .212, 4.2, HIDE, 96), seat, (0, TOP - .036, .04)); under(pebble('socle', .214, .009, .204, 5, DARK), seat, (0, TOP - .078, .04)); under(pebble('dossier', .215, .125, .03, 3.4, HIDE, 96), seat, (0, TOP + .27, .275), QX(.12))
under(lathe('colonne', [(.12, 0), (.115, .012), (.05, .03), (.034, .06), (.034, .30), (.026, .31), (.026, TOP - .2), (.07, TOP - .185), (.09, TOP - .17)], STEEL), seat, (0, .125, .04)); under(ring('reposepied', .17, .011, STEEL), seat, (0, .29, -.08), QX(PI / 2)); under(pebble('chariot', .22, .014, .19, 5, DARK), seat, (0, .115, .04)); under(limb('montant', .013, .013, .40, STEEL, 0), seat, (0, TOP - .09, .275), QX(.08))

def facing(d, y=V((0, 1, 0))):   # looks along d as a camera does, y above
    z = -d.normalized(); x = y.cross(z); x = x.normalized() if x.length > 1e-4 else V((1, 0, 0)); return Matrix((x, z.cross(x), z)).transposed().to_quaternion()
# ---- what its shadow falls on, and the light: the lamps of the room, and the room itself all round
def box(x, y, z, a, b, c): o = pebble('ombre', 1, 1, 1, 2, DARK, 4); bpy.data.meshes.remove(o.data); v = [(x + i * a / 2, y + j * b / 2, z + k * c / 2) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]; o = mesh('ombre', v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], DARK); o.is_shadow_catcher = True; [setattr(p, 'use_smooth', False) for p in o.data.polygons]
box(0, -.05, 0, 13.6, .1, 6.6); box(.56, 1.4, -3.05, 9, 1.8, .1); box(0, 1.4, 3.05, 9, 1.8, .1); box(-6.55, 1.2, .55, .1, 2.2, 4.5); box(6.55, 1.2, .55, .1, 2.2, 4.5); box(0, .51, -2.53, 10.6, .04, .98); box(0, .51, 2.53, 9.1, .04, .98)
def lamp(x, y, z, a, b, power, to, color=(1, .955, .9)):
    d = bpy.data.lights.new('lampe', 'AREA'); d.shape = 'RECTANGLE'; d.size, d.size_y, d.energy, d.color = a, b, power, color; o = bpy.data.objects.new('lampe', d); COL.objects.link(o); o.parent = root; o.location = (x, y, z); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = facing(V(to) - V((x, y, z)), V((0, 0, 1)) if a > b else V((1, 0, 0)))
for z in (-1.65, 1.65): lamp(0, 2.8, z, 10, .16, 170, (0, .5, z * .6))
for x in (-5.1, 5.1): lamp(x, 2.8, .4, .16, 3.4, 60, (x * .7, .5, .4))
w = bpy.data.worlds.new('piece'); S.world = w; w.use_nodes = True; N, Lk = w.node_tree.nodes, w.node_tree.links; bg = next(n for n in N if n.type == 'BACKGROUND'); pano = os.path.join(HERE, 'piece.jpg')
if os.path.exists(pano): e = N.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(pano); Lk.new(e.outputs[0], bg.inputs[0])
else: bg.inputs[0].default_value = (.35, .32, .29, 1)
bg.inputs[1].default_value = .75

# ---- the movement
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera')); COL.objects.link(cam); cam.parent = root; cam.rotation_mode = 'QUATERNION'; S.camera = cam; C = cam.data; C.sensor_fit = 'VERTICAL'; C.sensor_height = 24; C.clip_start = .02; C.dof.use_dof = True
P = D['frames']; n = len(P); last = {}
def key(o, fr, loc=None, rot=None, sc=None):
    if loc is not None: o.location = loc; o.keyframe_insert('location', frame=fr)
    if rot is not None:
        a = last.get(o.name); rot = rot.normalized(); rot = -rot if a and a.dot(rot) < 0 else rot; last[o.name] = rot.copy(); o.rotation_quaternion = rot; o.keyframe_insert('rotation_quaternion', frame=fr)
    if sc is not None: o.scale = sc; o.keyframe_insert('scale', frame=fr)
def basis(y, zhint): y = y.normalized(); x = y.cross(zhint); x = x.normalized() if x.length > 1e-4 else V((1, 0, 0)); z = x.cross(y); return Matrix((x, y, z)).transposed().to_quaternion()
def bend(a, b, l1, l2, pole):   # two bones from a to b, the joint on the side of pole
    d = b - a; L = min(max(d.length, abs(l1 - l2) + .01), (l1 + l2) * .995); u = d.normalized(); b = a + u * L; c = (l1 * l1 + L * L - l2 * l2) / (2 * L); s = pole - u * pole.dot(u); s = s.normalized() if s.length > 1e-4 else V((0, -1, 0)); return a + u * c + s * math.sqrt(max(0, l1 * l1 - c * c)), b
yb = None
try: bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
except Exception: pass
for i, q in enumerate(P):
    fr = i + 1; hp, hq = V(q['h'][:3]), Quaternion((q['h'][6], *q['h'][3:6])); c = q['c']; at, to = V(c[:3]), V(c[3:6]); key(cam, fr, at, facing(to - at) @ QZ(-math.radians(c[9]))); C.lens = 12 / math.tan(math.radians(c[6]) / 2); C.keyframe_insert('lens', frame=fr); C.dof.focus_distance = max(.25, c[7]); C.dof.keyframe_insert('focus_distance', frame=fr); C.dof.aperture_fstop = c[8] / 1.5; C.dof.keyframe_insert('aperture_fstop', frame=fr)
    sx, sz, sy = q['s']; look = hq @ V((0, 0, -1)); hy = math.atan2(-look.x, -look.z); d = math.atan2(math.sin(hy - sy), math.cos(hy - sy)); want = sy + max(-.7, min(.7, d * .45)); yb = want if yb is None else yb + math.atan2(math.sin(want - yb), math.cos(want - yb)) * .06; SQ, BQ = QY(sy), QY(yb)
    key(seat, fr, (sx, 0, sz), SQ); hc = hp + hq @ V((0, .004, .088)); key(head, fr, hc, hq); neckTop = hc + hq @ V((0, -.085, .022)); base = hc + V((0, -.172, 0)) + BQ @ V((0, 0, .03)); pel = V((sx, TOP + .072, sz)) + SQ @ V((0, 0, .05)); up = (base - pel).normalized(); fwd = BQ @ V((0, 0, 1)); cq = basis(up, fwd); key(chest, fr, base, cq); nd = neckTop - base; key(neck, fr, base, basis(nd, hq @ V((0, 0, 1))), (1, max(.4, nd.length / .1), 1))
    low = base + cq @ V((0, -.355, 0)); wb = pel + V((0, .05, 0)); wd = low - wb; key(waist, fr, wb, basis(wd, fwd), (1, max(.2, (wd.length + .02) / .13), 1)); key(pelvis, fr, pel, QY((yb + sy) / 2))
    for a in arms:
        e = a['e']; sh = base + cq @ V((e * SH, -.062, .004)); h = q['r' if e > 0 else 'l']
        if h: q1 = Quaternion((h[6], *h[3:6])); hand = V(h[:3]); point = h[7]
        else: hand = pel + SQ @ V((e * .135, .075, -.27)); q1 = SQ @ QX(-.35); point = 0
        wr = hand + q1 @ V((0, 0, .055)); el, wr = bend(sh, wr, UP, FO, V((0, -1, 0)) + BQ @ V((e * .55, 0, .35))); key(a['j'], fr, sh, basis(V((0, 1, 0)) + cq @ V((e * .35, 0, 0)), fwd)); key(a['u'], fr, sh, basis(el - sh, fwd)); key(a['el'], fr, el, basis(el - sh, fwd)); key(a['f'], fr, el, basis(wr - el, fwd)); key(a['w'], fr, wr); key(a['hand'], fr, wr + q1 @ V((0, 0, -.055)), q1)
        for f, ch in enumerate(a['fing']):
            b = (.1 + .22 * (1 - point) if f == 0 else .3 + point * .75 + f * .06) if h else .22 + f * .05
            for s, g in enumerate(ch): key(g, fr, rot=(QX(-PI / 2) if s == 0 else Quaternion()) @ QZ(e * b * (1 if s else .8)))
    for l in legs:
        e = l['e']; hip = pel + SQ @ V((e * .085, -.012, -.03)); foot = V((sx, .345, sz)) + SQ @ V((e * .1, 0, -.235)); kn, an = bend(hip, foot, TH, SN, SQ @ V((e * .16, .5, -1))); key(l['h'], fr, hip); key(l['t'], fr, hip, basis(kn - hip, fwd)); key(l['k'], fr, kn); key(l['s'], fr, kn, basis(an - kn, SQ @ V((0, 0, 1)))); key(l['f'], fr, an + SQ @ V((0, -.022, -.045)), SQ @ QX(.06))

# ---- the pictures
S.frame_start, S.frame_end = 1, n; S.render.fps = 24; S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, 100; S.render.engine = 'CYCLES'; Y = S.cycles; Y.samples = SPP; Y.use_adaptive_sampling = True; Y.adaptive_threshold = .02; Y.use_denoising = True; Y.max_bounces = 6; Y.sample_clamp_indirect = 4; S.render.film_transparent = True; S.render.use_motion_blur = True; S.render.motion_blur_shutter = .5; S.render.use_persistent_data = True
kind = 'CPU'
try:
    p = bpy.context.preferences.addons['cycles'].preferences
    for k in ('METAL', 'OPTIX', 'CUDA'):
        try: p.compute_device_type = k; p.get_devices()
        except Exception: continue
        if any(x.type == k for x in p.devices):
            for x in p.devices: x.use = x.type == k
            Y.device = 'GPU'; kind = k; break
except Exception as x: print('carte graphique', x)
print('MOTEUR', kind, flush=True); S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; I = S.render.image_settings; I.file_format = 'PNG'; I.color_mode = 'RGBA'; I.color_depth = '8'; I.compression = 15; os.makedirs(OUT, exist_ok=True); ONLY = [int(x) for x in A[5].split(',')] if len(A) > 5 else range(1, n + 1)
for fr in ONLY:
    f = os.path.join(OUT, '%05d.png' % fr)
    if os.path.exists(f): continue   # taken up again where it was left
    S.frame_set(fr); S.render.filepath = os.path.join(OUT, 'tmp.png'); bpy.ops.render.render(write_still=True); os.replace(os.path.join(OUT, 'tmp.png'), f); print('IMAGE', fr, n, flush=True)
