/* ---------------------------------------------------------------------------
   THE DARKROOM: a film (film.js, cameraman.js) made into a real 4K picture file.
   Each picture takes the time it needs. It is the mean of many, taken while the
   shutter is open (half of a 24th of a second) and from all over the opening of
   the lens: so what moves is blurred by moving, what is out of focus is blurred
   by a real lens, and no edge is jagged. The light is kept whole (half floats)
   until the very end, where it is developed:

     cine   a print: soft shoulder, deep but open blacks, warm lights over cool
            shades, a halo round what is very bright, fine grain
     log    flat and grey on purpose, to be graded by hand in DaVinci or another:
            the ACEScct curve, primaries of Rec.709

   The sound comes first, by itself: the film is played once from end to end at
   its own speed, with no picture made, and kept whole. (Until v27 it was taken
   a 24th of a second at a time between two pictures, and on a Quest it came out
   garbled: that stopping and starting is the likely cause, not proven.) It is then packed, unpacked
   again and compared with what was heard, before it goes into the film.
   For the pictures the rack plays again, unheard, one picture's worth of time
   at a time, so its screens and lamps are where the picture is.
   --------------------------------------------------------------------------- */
import { Muxer, ArrayBufferTarget, FileSystemWritableFileStreamTarget, StreamTarget } from './lib/mp4-muxer.js';
import { playFilm } from './film-player.js';
const FPS = 24, SHUTTER = .5, GA = 2.399963;
const VS = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const ADD = 'uniform sampler2D uA; uniform float uK; varying vec2 vU; void main() { vec3 c = texture2D(uA, vU).rgb; gl_FragColor = vec4(min(max(c, 0.), vec3(14.)) * uK, 1.); }';
const BLUR = 'uniform sampler2D uA; uniform vec2 uD; uniform float uT; varying vec2 vU; void main() { vec3 s = vec3(0.); float w = 0.; for (int i = -12; i <= 12; i++) { float k = exp(-float(i * i) / 60.); vec3 c = texture2D(uA, vU + uD * float(i)).rgb; s += max(c - uT, 0.) * k; w += k; } gl_FragColor = vec4(s / w, 1.); }';
const DEVELOP = `uniform sampler2D uA, uB, uC; uniform float uLog, uSeed; uniform vec2 uR; varying vec2 vU;
  float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float g2(vec2 p) { return (h(p) + h(p + 17.3) + h(p + 41.7) + h(p + 73.1)) * .5 - 1.; }
  vec3 cct(vec3 x) { return mix(10.5402377416545 * x + .0729055341958355, (log2(max(x, 1e-6)) + 9.72) / 17.52, step(.0078125, x)); }
  vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  void main() { vec3 c = texture2D(uA, vU).rgb, b = texture2D(uB, vU).rgb, w = texture2D(uC, vU).rgb; vec2 px = vU * uR * (2160. / uR.y);
    float n = g2(floor(px / 1.35) + uSeed * 61.) * .7 + g2(floor(px / 2.6) + uSeed * 37.) * .3;
    if (uLog > .5) { vec3 l = cct(c); gl_FragColor = vec4(l + n * .0035, 1.); return; }
    c += b * vec3(.09, .085, .08) + w * vec3(.22, .075, .03);   /* the bloom of the lens, then the red halo of the film's back */
    vec2 q = (vU - .5) * vec2(uR.x / uR.y, 1.); c *= mix(1., .5, smoothstep(.2, 1.15, dot(q, q) * 1.25));
    vec3 l = cct(c * .66); l = (l - .4135) * 1.2 + .4135; vec3 lin = exp2(l * 17.52 - 9.72); lin = max(lin - .0012, 0.);
    vec3 t = lin * (2.51 * lin + .03) / (lin * (2.43 * lin + .59) + .14); float y = dot(lin, vec3(.2126, .7152, .0722)), ty = y * (2.51 * y + .03) / (y * (2.43 * y + .59) + .14); vec3 k = lin * (ty / max(y, 1e-4)); t = mix(t, min(k, vec3(1.)), .35);
    float Y = dot(t, vec3(.2126, .7152, .0722)); t = mix(vec3(Y), t, 1.06); t += vec3(-.012, .0015, .016) * (1. - smoothstep(0., .42, Y)) * smoothstep(0., .06, Y); t *= mix(vec3(1.), vec3(1.035, 1.005, .945), smoothstep(.35, .95, Y));
    vec3 s = srgb(clamp(t, 0., 1.)); s = s * .985 + .008; float ys = dot(s, vec3(.333)); s += n * mix(.030, .010, smoothstep(.1, .85, ys)) * smoothstep(0., .05, ys + .02);
    gl_FragColor = vec4(s, 1.); }`;

const napping = ms => new Promise(r => setTimeout(r, ms));
/* the sound, as it leaves for the loudspeakers, in one go: [left, right], or null when stopped */
const TAP = "registerProcessor('film-tap', class extends AudioWorkletProcessor { constructor() { super(); this.a = new Float32Array(8192); this.n = 0; this.f = 0; } process(I) { const l = I[0][0], r = I[0][1] || l; if (!this.n) this.f = currentFrame; if (l) { this.a.set(l, this.n); this.a.set(r, 4096 + this.n); } else { this.a.fill(0, this.n, this.n + 128); this.a.fill(0, 4096 + this.n, 4224 + this.n); } this.n += 128; if (this.n === 4096) { this.port.postMessage([this.f, this.a.slice()]); this.n = 0; } return true; } });";
async function hear({ ac, space, rig, play, secs, stopped, heard }) {
  const u = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })); try { if (!ac.filmTap) await ac.audioWorklet.addModule(u); ac.filmTap = 1; } finally { URL.revokeObjectURL(u); }
  const sr = ac.sampleRate, N = Math.round(secs * sr), L = new Float32Array(N), R = new Float32Array(N), node = new AudioWorkletNode(ac, 'film-tap', { numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' }), reel = play(); let out = null, from = Infinity, got = 0;
  node.port.onmessage = e => { const [f, a] = e.data, at = f - from; if (from === Infinity || at + 4096 <= 0 || at >= N) { if (at >= N) got = N; return; } const s = Math.max(0, -at), c = Math.min(4096, N - at); L.set(a.subarray(s, c), at + s); R.set(a.subarray(4096 + s, 4096 + c), at + s); got = at + c; };
  try { out = space._rack.dest(); for (let i = 0; i < 100 && !out; i++) { await napping(100); out = space._rack.dest(); } if (!out) return null; out.connect(node); node.connect(ac.destination); await ac.resume(); await napping(1200);   /* the rack wakes up */
    from = Math.ceil(ac.currentTime * sr); const t0 = from / sr; let was = 0, seen = performance.now(), last = -1;
    while (got < N) { if (stopped()) return null; const t = Math.min(secs, Math.max(0, ac.currentTime - t0)); if (t !== last) { last = t; seen = performance.now(); } else if (t < secs && performance.now() - seen > 1500) { seen = performance.now(); ac.resume(); } reel.step(rig, t * 1000); space.update(t, Math.min(.1, Math.max(.001, t - was)), null); was = t; heard(t / secs); await napping(10); }
    return [L, R]; } finally { node.port.onmessage = null; try { if (out) out.disconnect(node); node.disconnect(); } catch (_) {} reel.stop(); await napping(400); } }
/* is b (unpacked) the same music as a? compared where it is loud, and wherever the packing has moved it to */
export const sameSound = (a, b) => { const W = 2048, at = []; for (let i = 6000; i + W + 6000 < Math.min(a.length, b.length); i += W * 4) { let e = 0; for (let k = 0; k < W; k += 4) e += a[i + k] ** 2; at.push([e, i]); } at.sort((p, q) => q[0] - p[0]); const top = at.filter((_, i) => i % Math.max(1, Math.floor(at.length / 12)) === 0).filter(q => q[0] > .001).slice(0, 6); if (!top.length) return 1;
  const like = (i, s) => { let x = 0, y = 0, z = 0; for (let k = 0; k < W; k++) { const p = a[i + k], q = b[i + k + s]; x += p * q; y += p * p; z += q * q; } return x / Math.sqrt(y * z + 1e-12); }; let shift = 0, best = -1; for (let s = -4500; s <= 4500; s++) { const c = like(top[0][1], s); if (c > best) { best = c; shift = s; } } return top.reduce((m, q) => m + like(q[1], shift), 0) / top.length; };
async function pack([L, R], sr) { const N = L.length;
  for (const codec of ['mp4a.40.2', 'opus']) { const q = { codec, sampleRate: sr, numberOfChannels: 2, bitrate: 256000 }, bits = []; let bad = null, enc = null, dec = null; try { if (typeof AudioEncoder === 'undefined' || !(await AudioEncoder.isConfigSupported(q)).supported) continue;
      enc = new AudioEncoder({ output: (c, m) => bits.push([c, m]), error: e => { bad = e; } }); enc.configure(q); for (let i = 0; i < N && !bad; i += 1024) { const d = new Float32Array(2048); d.set(L.subarray(i, i + 1024)); d.set(R.subarray(i, i + 1024), 1024); const a = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: 1024, numberOfChannels: 2, timestamp: Math.round(i / sr * 1e6), data: d }); enc.encode(a); a.close(); while (enc.encodeQueueSize > 40 && !bad) await napping(2); } await enc.flush(); if (bad || !bits.length) throw bad || new Error('empty');
      const conf = bits[0][1].decoderConfig, back = [[], []]; if (typeof AudioDecoder !== 'undefined') { dec = new AudioDecoder({ output: a => { for (const c of [0, 1]) { const x = new Float32Array(a.numberOfFrames); a.copyTo(x, { planeIndex: Math.min(c, a.numberOfChannels - 1), format: 'f32-planar' }); back[c].push(x); } a.close(); }, error: e => { bad = e; } }); dec.configure(conf); for (const [c] of bits) { dec.decode(c); while (dec.decodeQueueSize > 40 && !bad) await napping(2); } await dec.flush(); if (bad) throw bad;
        const whole = P => { const x = new Float32Array(P.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of P) { x.set(p, i); i += p.length; } return x; }, k = sr === (conf.sampleRate || sr) || codec !== 'opus' ? Math.min(sameSound(L, whole(back[0])), sameSound(R, whole(back[1]))) : 1; console.log('film sound', codec, k.toFixed(3)); if (!(k > .8)) throw new Error('not the same music ' + k.toFixed(2)); }
      return { codec, bits }; } catch (e) { console.warn('film sound', codec, e); } finally { for (const x of [enc, dec]) try { if (x && x.state !== 'closed') x.close(); } catch (_) {} } }
  return null; }

/* the musician made elsewhere, laid over the room before the light is developed: his pictures are clear where he is not, and dark where his shadow falls */
const LAY = 'uniform sampler2D uA; varying vec2 vU; void main() { vec4 t = texture2D(uA, vU); vec3 c = mix(t.rgb / 12.92, pow((t.rgb + .055) / 1.055, vec3(2.4)), step(.04045, t.rgb)); gl_FragColor = vec4(c * t.a, t.a); }';
export async function renderFilm({ THREE, renderer, scene, camera, rig, space, film, look = 'cine', W = 3840, H = 2160, shots = 24, seconds = 1e9, file = null, sink = null, man = null, tell = () => {}, heard = () => {}, stopped = () => false, still = null }) {
  const codec = still ? null : await (async () => { for (const c of ['hvc1.1.6.L153.B0', 'avc1.640034', 'avc1.640033', 'avc1.640028']) { const q = { codec: c, width: W, height: H, bitrate: W > 2000 ? 90e6 : 30e6, framerate: FPS, latencyMode: 'quality' }; try { if (typeof VideoEncoder !== 'undefined' && (await VideoEncoder.isConfigSupported(q)).supported) return q; } catch (_) {} } return null; })(); if (!codec && !still) throw new Error('codec');
  const n = Math.max(1, Math.floor(Math.min(seconds, film.ms / 1000 - .05) * FPS)), keep = { size: renderer.getSize(new THREE.Vector2()), ratio: renderer.getPixelRatio(), tone: renderer.toneMapping, aspect: camera.aspect, near: camera.near }, rt = (w, h, type, depth = false) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const one = rt(W, H, THREE.HalfFloatType, true), sum = rt(W, H, THREE.HalfFloatType), S = 8, b1 = rt(W / S, H / S, THREE.HalfFloatType), b2 = b1.clone(), c1 = rt(W / S / 2, H / S / 2, THREE.HalfFloatType), c2 = c1.clone();
  const cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), stage = new THREE.Scene(); stage.add(quad); quad.frustumCulled = false; const mat = (f, u, more = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...more });
  const add = mat(ADD, { uA: one.texture, uK: 1 / shots }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true }), blur = mat(BLUR, { uA: null, uD: new THREE.Vector2(), uT: 0 }), dev = mat(DEVELOP, { uA: sum.texture, uB: b2.texture, uC: c2.texture, uLog: look === 'log' ? 1 : 0, uSeed: 0, uR: new THREE.Vector2(W, H) }), pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, cam2); }, soften = (from, a, b, t, wide) => { const w = a.width, h = a.height; blur.uniforms.uT.value = t; blur.uniforms.uA.value = from; blur.uniforms.uD.value.set(wide / w, 0); pass(blur, a); blur.uniforms.uT.value = 0; blur.uniforms.uA.value = a.texture; blur.uniforms.uD.value.set(0, wide / h); pass(blur, b); };
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.NoToneMapping; camera.aspect = W / H; camera.near = .06; camera.updateProjectionMatrix(); const canvas = renderer.domElement, auto = renderer.autoClear;
  const ac = still === null ? space.ac : null, play = () => playFilm({ THREE, scene, camera, space, film, ended() {}, clay: !man });
  const manT = new THREE.Texture(), lay = mat(LAY, { uA: manT }, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true }); manT.flipY = false; manT.generateMipmaps = false; manT.minFilter = THREE.LinearFilter;
  let reel = null; const nap = ms => new Promise(r => setTimeout(r, ms));
  let video = null, muxer = null, target = null, err = null, music = null, sound = null, clock = 0, out = null, loud = 1, t0 = 0;
  try { if (ac) { music = await hear({ ac, space, rig, play, secs: n / FPS, stopped, heard }); if (stopped()) return null; if (music) sound = await pack(music, ac.sampleRate); }
    reel = play(); if (ac) { out = space._rack.dest(); await nap(1200); if (out) { loud = out.gain.value; out.gain.value = 0; } await ac.suspend(); await nap(60); clock = ac.currentTime; } t0 = performance.now();
    if (!still) { target = sink ? new StreamTarget({ onData: (d, p) => sink.onData(d, p), chunked: true, chunkSize: 1 << 23 }) : file ? new FileSystemWritableFileStreamTarget(file) : new ArrayBufferTarget(); muxer = new Muxer({ target, fastStart: file || sink ? false : 'in-memory', video: { codec: codec.codec[0] === 'h' ? 'hevc' : 'avc', width: W, height: H, frameRate: FPS }, firstTimestampBehavior: 'offset', ...(sound ? { audio: { codec: sound.codec === 'opus' ? 'opus' : 'aac', numberOfChannels: 2, sampleRate: ac.sampleRate } } : {}) }); video = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => { err = e; } }); video.configure(codec); }
    let sent = 0; const pour = to => { while (sound && sent < sound.bits.length && sound.bits[sent][0].timestamp <= to * 1e6) muxer.addAudioChunk(...sound.bits[sent++]); };
    const C = film.camera, cr = Object.fromEntries(C.rows.map((k, i) => [k, i])), first = still === null ? 0 : Math.round(still * FPS), last = still === null ? n : first + 1;
    for (let i = still === null ? 0 : Math.max(0, first - 30); i < last; i++) { if (stopped()) return null; if (err) throw err; const t = i / FPS;
      if (ac) { const goal = clock + t; if (ac.currentTime < goal) { await ac.resume(); while (ac.currentTime < goal) await nap(3); await ac.suspend(); } pour(t); }
      reel.step(rig, t * 1000); space.update(t, 1 / FPS, null); if (i < first) continue; renderer.shadowMap.needsUpdate = true;
      const q = C.f[Math.min(C.f.length - 1, Math.round(t * C.fps))], F = Math.max(.25, q[cr.focus] / 1000), mm = 12 / Math.tan(q[cr.fov] * Math.PI / 360), open = mm / 2000 / q[cr.f] * 1.5; renderer.setRenderTarget(sum); renderer.setClearColor(0, 1); renderer.clear(); renderer.autoClear = true;
      for (let k = 0; k < shots; k++) { const u = (k + .5) / shots; reel.step(rig, (t + (u - .5) * SHUTTER / FPS) * 1000); camera.aspect = W / H; camera.updateProjectionMatrix(); /* a point of the lens, and a point of the pixel */ const r = Math.sqrt(((k * .618034 + i * .37) % 1)) * open, a = k * GA + i * 1.7, dx = Math.cos(a) * r, dy = Math.sin(a) * r, P = camera.projectionMatrix.elements, jx = ((k * .754878 + .5) % 1 - .5) * 2 / W, jy = ((k * .569840 + .5) % 1 - .5) * 2 / H; camera.translateX(dx); camera.translateY(dy); camera.updateMatrixWorld(true); P[8] += -dx * P[0] / F + jx; P[9] += -dy * P[5] / F + jy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); renderer.setRenderTarget(one); renderer.render(scene, camera); renderer.shadowMap.needsUpdate = false; renderer.autoClear = false; pass(add, sum); renderer.autoClear = true; }
      if (man) { const b = await man(i); if (b) { manT.image = b; manT.needsUpdate = true; renderer.autoClear = false; pass(lay, sum); renderer.autoClear = true; b.close(); } }
      if (look !== 'log') { soften(sum.texture, b1, b2, .75, 1.4); soften(sum.texture, c1, c2, 1.1, 1); } dev.uniforms.uSeed.value = i % 997; pass(dev, null);
      if (still !== null) return canvas; const f = new VideoFrame(canvas, { timestamp: Math.round(i / FPS * 1e6), duration: Math.round(1e6 / FPS) }); video.encode(f, { keyFrame: i % 48 === 0 }); f.close(); while (video.encodeQueueSize > 3) await nap(5); if (sink) await sink.ready(); tell(i + 1, n, (performance.now() - t0) / (i + 1) * (n - i - 1) / 1000); await nap(0); }
    await video.flush(); pour(1e9); if (err) throw err; muxer.finalize(); if (file) await file.close(); let wav = null; if (music && !sound) { const [L, Rr] = music, m = L.length, b = new DataView(new ArrayBuffer(44 + m * 4)), s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0))); s(0, 'RIFF'); b.setUint32(4, 36 + m * 4, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, ac.sampleRate, true); b.setUint32(28, ac.sampleRate * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, m * 4, true); for (let i = 0; i < m; i++) { b.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); b.setInt16(46 + i * 4, Math.max(-1, Math.min(1, Rr[i])) * 32767, true); } wav = new Blob([b.buffer], { type: 'audio/wav' }); }
    return { mp4: file || sink ? null : new Blob([target.buffer], { type: 'video/mp4' }), wav, codec: codec.codec, frames: n };
  } finally { if (reel) reel.stop(); try { if (video && video.state !== 'closed') video.close(); } catch (_) {} if (out) out.gain.value = loud; if (ac) ac.resume(); for (const r of [one, sum, b1, b2, c1, c2]) r.dispose(); manT.dispose(); for (const m of [add, blur, dev, lay]) m.dispose(); quad.geometry.dispose(); renderer.autoClear = auto; renderer.setRenderTarget(null); renderer.toneMapping = keep.tone; renderer.setPixelRatio(keep.ratio); renderer.setSize(keep.size.x, keep.size.y, false); camera.aspect = keep.aspect; camera.near = keep.near; camera.updateProjectionMatrix(); }
}
