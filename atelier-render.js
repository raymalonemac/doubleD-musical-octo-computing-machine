/* The rack films itself for the film lab (atelier/atelier.mjs): this page was opened out of sight by it, on the same machine. It takes the film and
   Blender's pictures of the musician from there, and brings the video back piece by piece as it is written. */
import { renderFilm } from './film-render.js';
export async function atelier(id, x) { const at = '/travail/' + id + '/', post = (w, b) => fetch(at + w, { method: 'POST', body: b }), json = async w => (await fetch(at + w)).json(); let line = Promise.resolve(), wait = 0;
  try { const [film, o] = await Promise.all([json('film.json'), json('commande')]), gl = x.renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'); await post('dit', JSON.stringify({ i: 0, n: 1, gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '' })); let told = 0;
    const man = o.man ? async i => { const r = await fetch(at + String(i + 1).padStart(5, '0') + '.png'); return r.ok ? createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'flipY' }) : null; } : null;
    const sink = { onData(data, position) { const b = data.slice(); wait++; line = line.then(() => post('data?at=' + position, b)).finally(() => wait--); }, ready: async () => { while (wait > 6) await new Promise(r => setTimeout(r, 10)); await line; } };
    const r = await renderFilm({ ...x, film, look: o.look, W: o.W, H: o.H, shots: o.shots, seconds: o.frames ? o.frames / 24 + .001 : 1e9, sink, man, heard: () => { if (performance.now() - told > 900) { told = performance.now(); post('dit', JSON.stringify({ i: 0, n: 1 })); } },   /* the music is taken first: still alive */
      tell: (i, n) => { if (performance.now() - told > 900 || i === n) { told = performance.now(); post('dit', JSON.stringify({ i, n })); } } }); await line; if (r.wav) await post('wav', r.wav); await post('fini', '{}'); }
  catch (e) { console.error(e); await post('panne', JSON.stringify({ why: String(e && e.message || e) })); } }
