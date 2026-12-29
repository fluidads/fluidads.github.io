import { SIZES, cropFor, checkArea, arrange, fitCopy, weigh, contrast, textOn, zip } from './core.js';
const $ = (id) => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif', pen = document.createElement('canvas').getContext('2d');
const font = (px, bold) => `${bold ? 700 : 400} ${px}px ${FONT}`;
const measure = (t, px, bold) => { pen.font = font(px, bold); return pen.measureText(t).width; };
let img = null, run = 0, timer = 0;

const cards = SIZES.map((s) => {
  const fig = el('figure', null, s.w < 180 ? 'slim' : ''), cap = el('figcaption'), art = el('div', null, 'art'), c = el('canvas'), g = el('i'), info = el('div', null, 'info');
  c.width = s.w; c.height = s.h; c.setAttribute('role', 'img'); art.style.width = s.w + 'px'; cap.append(el('strong', `${s.w} × ${s.h}`), el('span', s.name));
  const fit = el('span'), weight = el('span'), b = el('button', 'Download'); b.type = 'button'; b.setAttribute('aria-label', `Download ${s.w} by ${s.h}`);
  art.append(c, g); info.append(fit, weight, b); fig.append(cap, art, info); $('ads').append(fig);
  const card = { s, c, g, fit, weight, blob: null }; b.onclick = async () => { b.disabled = true; try { const f = await file(card, options()); save(f, name(s)); } catch (e) { $('msg').textContent = e.message; } b.disabled = false; }; return card;
});
const inRange = (id, lo, hi, fallback) => { const v = $(id).value.trim() === '' ? NaN : Number($(id).value); return Number.isFinite(v) && v >= lo && v <= hi ? v : fallback; };
function options() {
  return { headline: $('headline').value.trim(), button: $('button').value.trim(), bg: $('bg').value, fg: $('fg').value, bb: $('bb').value, margin: inRange('margin', 0, 20, 8), limit: inRange('limit', 1, 10000, null),
    area: { x: $('fx').value / 100, y: $('fy').value / 100, w: $('aw').value / 100, h: $('ah').value / 100 }, type: $('type').value, quality: $('quality').value / 100 };
}
function paint(card, o) {
  const { s, c } = card, x = c.getContext('2d'), plan = arrange(s.w, s.h, !!img, !!(o.headline || o.button)), state = { crop: '', soft: false, text: true };
  x.fillStyle = o.bg; x.fillRect(0, 0, s.w, s.h);
  if (plan.image) {
    const r = plan.image, k = cropFor(img.width, img.height, r.w, r.h, o.area.x, o.area.y);
    x.imageSmoothingQuality = 'high'; x.drawImage(img, k.sx, k.sy, k.sw, k.sh, r.x, r.y, r.w, r.h);
    state.crop = checkArea(k, img.width, img.height, o.area, o.margin); state.soft = k.scale > 1.01;
  }
  if (plan.text) {
    const r = plan.text, f = fitCopy(o, r, o.margin, measure); state.text = f.fits;
    if (f.fits) {
      const lh = f.size * 1.12, th = f.lines.length * lh, left = r.x + o.margin; x.textBaseline = 'middle'; x.textAlign = 'left';
      const total = th + (f.button ? f.gap + f.button.h : 0), top = f.wide ? r.y + (r.h - th) / 2 : r.y + (r.h - total) / 2;
      x.fillStyle = o.fg; x.font = font(f.size, true); f.lines.forEach((l, i) => x.fillText(l, left, top + lh * (i + 0.5)));
      if (f.button) { const b = f.button, bx = f.wide && f.lines.length ? r.x + r.w - o.margin - b.w : left, by = f.wide ? r.y + (r.h - b.h) / 2 : top + th + f.gap; x.fillStyle = o.bb; x.fillRect(bx, by, b.w, b.h); x.fillStyle = textOn(o.bb); x.font = font(b.size, true); x.textAlign = 'center'; x.fillText(o.button, bx + b.w / 2, by + b.h / 2 + 0.5); }
    }
  }
  c.setAttribute('aria-label', `${s.w} by ${s.h} ad preview`);
  const m = o.margin; Object.assign(card.g.style, { left: `${m / s.w * 100}%`, right: `${m / s.w * 100}%`, top: `${m / s.h * 100}%`, bottom: `${m / s.h * 100}%` }); card.g.hidden = !$('guides').checked || !m;
  const [text, cls] = !state.text ? ["Copy doesn't fit", 'bad'] : state.crop === 'cut' ? ['Important area is cut', 'bad'] : state.crop === 'tight' ? ['Inside the safe margin', 'warn'] : state.soft ? ['Picture is enlarged', 'warn'] : state.crop || o.headline || o.button ? ['Fits', ''] : ['Empty', 'none'];
  card.fit.textContent = text; card.fit.className = cls; return cls;
}
const file = (card, o) => new Promise((ok, no) => card.c.toBlob((b) => (b ? ok(b) : no(new Error("This browser couldn't make the file."))), o.type, o.quality));
const name = (s) => `ad-${s.id}.${$('type').value === 'image/png' ? 'png' : 'jpg'}`;
function save(blob, as) { const a = el('a'), u = URL.createObjectURL(blob); a.href = u; a.download = as; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); $('msg').textContent = `Saved ${as}`; }

async function draw() {
  const id = ++run, o = options(); $('msg').textContent = '';
  Object.assign($('area').style, { left: `${(o.area.x - o.area.w / 2) * 100}%`, top: `${(o.area.y - o.area.h / 2) * 100}%`, width: `${o.area.w * 100}%`, height: `${o.area.h * 100}%` });
  $('qrow').hidden = o.type === 'image/png';
  const low = (o.headline || o.button) && contrast(o.fg, o.bg) < 4.5; $('contrast').className = low ? 'bad' : ''; $('contrast').textContent = `Text contrast ${(Math.floor(contrast(o.fg, o.bg) * 10) / 10).toFixed(1)}:1.${low ? ' Aim for 4.5:1 or more.' : ''}`;
  const states = cards.map((c) => paint(c, o));
  clearTimeout(timer);
  timer = setTimeout(async () => {
    let over = 0;
    for (const c of cards) {
      let b; try { b = await file(c, o); } catch { b = null; } if (id !== run) return;
      const limit = o.limit ?? c.s.guide ?? null; if (!b) { c.weight.textContent = 'Weight unknown'; c.weight.className = 'warn'; continue; }
      const w = weigh(b.size, limit); if (w.over) over++; c.weight.textContent = `${w.text}${limit ? ` of ${limit}` : ''}`; c.weight.className = w.over ? 'bad' : limit ? '' : 'none';
    }
    const bad = states.filter((s) => s === 'bad').length, warn = states.filter((s) => s === 'warn').length;
    $('sum').textContent = !img && !o.headline && !o.button ? 'Open a picture or type a headline to start.' : bad || warn || over ? [bad && `${bad} of ${cards.length} sizes need changes`, warn && `${warn} to look at`, over && `${over} over the weight limit`].filter(Boolean).join(', ') + '.' : `All ${cards.length} sizes fit.`;
  }, 160);
}
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };

$('form').onsubmit = (e) => e.preventDefault(); $('form').addEventListener('input', (e) => { if (e.target !== $('file')) later(); });
let load = 0;
$('file').onchange = async () => {
  const f = $('file').files[0], id = ++load; if (!f) return;
  const refuse = (t) => { $('file').value = ''; $('msg').textContent = t; };
  if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(f.type)) return refuse('Choose a PNG, JPEG, WebP, GIF or AVIF image.');
  if (f.size > 40e6) return refuse('That image is over 40 MB. Choose a smaller one.');
  let next; try { next = await createImageBitmap(f); } catch { return refuse("That file couldn't be read as an image."); }
  if (id !== load) return next.close();
  if (next.width * next.height > 100e6) { next.close(); return refuse('That image has over 100 million pixels. Choose a smaller one.'); }
  img?.close(); img = next; for (const [k, v] of [['fx', 50], ['fy', 50], ['aw', 30], ['ah', 40]]) $(k).value = v;
  const c = $('src'), k = Math.min(1, 640 / Math.max(img.width, img.height)); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  $('imgtools').hidden = false; draw();
};
$('drop').onclick = () => { load++; img?.close(); img = null; $('file').value = ''; $('imgtools').hidden = true; draw(); $('file').focus(); };
const point = (e) => { const r = $('pic').getBoundingClientRect(); $('fx').value = (e.clientX - r.left) / r.width * 100; $('fy').value = (e.clientY - r.top) / r.height * 100; later(); };
$('pic').onpointerdown = (e) => { if (e.pointerType === 'mouse') { $('pic').setPointerCapture(e.pointerId); } point(e); }; $('pic').onpointermove = (e) => { if ($('pic').hasPointerCapture(e.pointerId) && e.pointerType === 'mouse') point(e); };
$('all').onclick = async () => {
  $('all').disabled = true; $('msg').textContent = 'Making files';
  try { const o = options(), out = []; for (const c of cards) out.push({ name: name(c.s), bytes: new Uint8Array(await (await file(c, o)).arrayBuffer()) }); save(new Blob([zip(out)], { type: 'application/zip' }), 'ad-sizes.zip'); } catch (e) { $('msg').textContent = e.message; }
  $('all').disabled = false;
};
draw();
