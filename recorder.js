/* ---------------------------------------------------------------------------
   THE RECORDER OF THE SESSION (Dec 27, 2026). What goes to the loudspeakers,
   sample for sample: 32-bit float, at the rate of the machine, never squeezed.

   Sound comes first. The tape sits on the thread of the sound and only copies;
   its memory (8 MB, some twenty seconds) is set aside before it starts and goes
   round and round. It hands its pieces straight to a thread of their own that
   writes them to disk: the thread of the pictures never touches them. The file
   is whole at every second, so a closed page loses nothing.

   guard: listens for sound that comes late, all the time, and asks the pictures
   to give way: they get their finesse back only when nothing is being taped.
   --------------------------------------------------------------------------- */
const HEAD = `
const N = 8192;
registerProcessor('rack-tape', class extends AudioWorkletProcessor {
  constructor() { super(); this.pool = []; for (let i = 0; i < 128; i++) this.pool.push(new Float32Array(N * 2)); this.b = null; this.i = 0; this.on = false; this.out = null; this.next = 0; this.lost = 0; this.extra = 0; this.w = 0; this.w0 = Date.now(); this.f0 = currentFrame; this.best = 1e9; this.base = null;
    this.port.onmessage = e => { const d = e.data; if (d.port) { this.out = d.port; this.out.onmessage = q => { if (this.pool.length < 400) this.pool.push(q.data); }; } else if (d.end) this.dead = true; else if (d.on !== undefined) { if (d.on) { this.lost = 0; this.next = currentFrame; this.b = null; this.on = true; } else if (this.on) { this.on = false; this.push(); this.out.postMessage({ end: 1, lost: this.lost }); } } }; }
  push() { if (this.b) { const b = this.b; this.b = null; this.out.postMessage({ b, n: this.i }, [b.buffer]); } }
  process(I) { if (this.dead) return false; const L = I[0][0], R = I[0][1] || L, n = 128;
    if (this.on) { if (currentFrame !== this.next) this.lost += currentFrame - this.next; this.next = currentFrame + n; if (!this.b) { this.b = this.pool.pop() || new Float32Array(N * 2); this.i = 0; } const b = this.b; let i = this.i * 2; if (L) for (let k = 0; k < n; k++) { b[i++] = L[k]; b[i++] = R[k]; } else for (let k = 0; k < n * 2; k++) b[i++] = 0; if ((this.i += n) >= N) this.push(); }
    /* late: how far the sound is behind the clock on the wall, the best of each second */
    const late = Date.now() - this.w0 - (currentFrame - this.f0) / sampleRate * 1000; if (late < this.best) this.best = late; if (++this.w >= sampleRate / n) { this.w = 0; if (this.base !== null) { const d = this.best - this.base; if (d > 12 && d < 5000) this.port.postMessage({ late: d }); } this.base = this.best; this.best = 1e9; }
    return true; } });`;
const HAND = `
let H = null, acc = null, name = '', bytes = 0, sr = 48000, mem = null, dir = null, port = null, part = 1, stem = '', names = [], chain = Promise.resolve();
const head = n => { const v = new DataView(new ArrayBuffer(58)), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); s(0, 'RIFF'); v.setUint32(4, 50 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 18, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true); v.setUint16(36, 0, true); s(38, 'fact'); v.setUint32(42, 4, true); v.setUint32(46, n / 8, true); s(50, 'data'); v.setUint32(54, n, true); return new Uint8Array(v.buffer); };
const open = async () => { bytes = 0; name = stem + (part > 1 ? ' ' + part : '') + '.wav'; names.push(name); acc = null; try { dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('bandes', { create: true }); H = await dir.getFileHandle(name, { create: true }); acc = await H.createSyncAccessHandle(); acc.truncate(0); acc.write(head(0), { at: 0 }); mem = null; } catch (_) { acc = null; mem = []; } };
const shut = () => { if (acc) { acc.write(head(bytes), { at: 0 }); acc.flush(); acc.close(); acc = null; } else if (mem) { postMessage({ blob: new Blob([head(bytes), ...mem], { type: 'audio/wav' }), name }); mem = null; } };
let since = 0; const put = async (b, n) => { const u = new Uint8Array(b.buffer, 0, n * 8); if (bytes + u.length > 4.2e9) { shut(); part++; await open(); } if (acc) { try { acc.write(u, { at: 58 + bytes }); } catch (e) { postMessage({ full: 1 }); return; } } else mem.push(u.slice()); bytes += u.length; since += n; if (acc && since > sr) { since = 0; acc.write(head(bytes), { at: 0 }); } };
onmessage = e => { const d = e.data; if (d.port) { port = d.port; port.onmessage = q => { const m = q.data; chain = chain.then(async () => { if (m.end) { shut(); postMessage({ done: names, lost: m.lost }); } else { await put(m.b, m.n); port.postMessage(m.b, [m.b.buffer]); } }); }; } else if (d.stem) { chain = chain.then(async () => { sr = d.sr; stem = d.stem; part = 1; names = []; since = 0; await open(); postMessage({ ready: 1 }); }); } };`;

const url = t => URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
let ac = null, src = null, node = null, hand = null, ready = null, lock = null, t0 = 0, busy = false;
export const tape = { on: false, last: null, lost: 0, told: new Set(), slip: null, get secs() { return this.on && ac ? ac.currentTime - t0 : 0; } };
const tell = () => { for (const f of tape.told) f(tape); };

/* where the sound of the rack comes out: the tape is laid along it, and is ready before anybody asks */
tape.use = (a, out) => { if (node && ac === a && src === out) return; tape.end(); ac = a; src = out; ready = ac.audioWorklet.addModule(url(HEAD)).then(() => { if (src !== out) return; node = new AudioWorkletNode(ac, 'rack-tape', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' }); node.port.onmessage = e => { if (e.data.late && tape.slip) tape.slip(e.data.late); }; hand = new Worker(url(HAND)); const ch = new MessageChannel(); node.port.postMessage({ port: ch.port1 }, [ch.port1]); hand.postMessage({ port: ch.port2 }, [ch.port2]); hand.onmessage = e => { const d = e.data; if (d.ready) { node.port.postMessage({ on: 1 }); t0 = ac.currentTime; } if (d.blob) tape.held.set(d.name, d.blob); if (d.full && tape.on) tape.stop(); if (d.done) { busy = false; tape.last = d.done; tape.lost = d.lost; tell(); } }; src.connect(node); node.connect(ac.destination); }).catch(e => console.warn('tape', e)); };
tape.held = new Map();
tape.end = () => { if (tape.on) tape.stop(); const n = node, s = src, h = hand; node = src = hand = null; if (n) { setTimeout(() => { try { s.disconnect(n); } catch (_) {} n.port.postMessage({ end: 1 }); n.disconnect(); setTimeout(() => h.terminate(), 3000); }, 400); } };
tape.start = async () => { if (tape.on || busy || !src) return; await ready; if (!node) return; tape.on = busy = true; tape.last = null; const d = new Date(), z = n => String(n).padStart(2, '0'); hand.postMessage({ stem: `Rack ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}`, sr: ac.sampleRate }); t0 = ac.currentTime; tell(); try { if (navigator.storage.persist) navigator.storage.persist(); lock = await navigator.wakeLock.request('screen'); } catch (_) {} };
tape.stop = () => { if (!tape.on) return; tape.on = false; node.port.postMessage({ on: 0 }); if (lock) { lock.release().catch(() => {}); lock = null; } tell(); };
tape.toggle = () => tape.on ? tape.stop() : tape.start();
document.addEventListener('visibilitychange', async () => { if (tape.on && !document.hidden) try { lock = await navigator.wakeLock.request('screen'); } catch (_) {} });

/* the takes that are kept */
const drawer = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('bandes', { create: true });
tape.list = async () => { const L = [...tape.held].map(([name, b]) => ({ name, size: b.size })); try { for await (const [name, h] of (await drawer()).entries()) { const f = await h.getFile(); L.push({ name, size: f.size }); } } catch (_) {} return L.sort((a, b) => a.name < b.name ? 1 : -1); };
tape.file = async name => { if (tape.held.has(name)) return new File([tape.held.get(name)], name, { type: 'audio/wav' }); const f = await (await (await drawer()).getFileHandle(name)).getFile(); return new File([f], name, { type: 'audio/wav' }); };
tape.drop = async name => { tape.held.delete(name); try { await (await drawer()).removeEntry(name); } catch (_) {} };
