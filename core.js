// Pure geometry, text fitting and zip writing. No DOM access.
// guide: initial file weight in kB from the IAB fixed size ad specifications, where the size is listed there.
export const SIZES = [
  { w: 300, h: 250, name: 'Medium rectangle', guide: 150 }, { w: 728, h: 90, name: 'Leaderboard', guide: 150 },
  { w: 160, h: 600, name: 'Wide skyscraper', guide: 150 }, { w: 320, h: 50, name: 'Mobile leaderboard', guide: 50 },
  { w: 300, h: 600, name: 'Half page' }, { w: 970, h: 250, name: 'Billboard', guide: 250 },
  { w: 970, h: 90, name: 'Large leaderboard', guide: 200 }, { w: 320, h: 100, name: 'Large mobile banner' },
  { w: 336, h: 280, name: 'Large rectangle' }, { w: 300, h: 50, name: 'Mobile banner', guide: 50 },
  { w: 120, h: 600, name: 'Skyscraper' }, { w: 468, h: 60, name: 'Banner' },
].map((s) => ({ ...s, id: `${s.w}x${s.h}` }));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The largest part of the image with the target shape, centred as near as possible to the focus point (0 to 1).
export function cropFor(imgW, imgH, w, h, fx = 0.5, fy = 0.5) {
  if (![imgW, imgH, w, h].every((v) => Number.isFinite(v) && v > 0)) throw new Error('Image and ad sizes must be above zero.');
  const scale = Math.max(w / imgW, h / imgH), sw = Math.min(imgW, w / scale), sh = Math.min(imgH, h / scale);
  return { sx: clamp(fx * imgW - sw / 2, 0, imgW - sw), sy: clamp(fy * imgH - sh / 2, 0, imgH - sh), sw, sh, scale };
}
// Is the important area inside the crop, at least `margin` ad pixels from each edge?
export function checkArea(crop, imgW, imgH, area, margin = 0) {
  const m = margin / crop.scale, eps = 0.01;
  const left = clamp(area.x - area.w / 2, 0, 1) * imgW, right = clamp(area.x + area.w / 2, 0, 1) * imgW;
  const top = clamp(area.y - area.h / 2, 0, 1) * imgH, bottom = clamp(area.y + area.h / 2, 0, 1) * imgH;
  const inside = (pad) => left >= crop.sx + pad - eps && right <= crop.sx + crop.sw - pad + eps && top >= crop.sy + pad - eps && bottom <= crop.sy + crop.sh - pad + eps;
  if (inside(m)) return 'clear';
  return inside(0) ? 'tight' : 'cut';
}

// Where the picture and the text go in one ad.
export function arrange(w, h, hasImage, hasText) {
  if (!hasText) return { image: hasImage ? { x: 0, y: 0, w, h } : null, text: null };
  if (!hasImage) return { image: null, text: { x: 0, y: 0, w, h } };
  if (w / h >= 1.6) { const iw = Math.round(Math.min(w * 0.4, h * 1.9)); return { image: { x: 0, y: 0, w: iw, h }, text: { x: iw, y: 0, w: w - iw, h } }; }
  const ih = Math.round(h * 0.54); return { image: { x: 0, y: 0, w, h: ih }, text: { x: 0, y: ih, w, h: h - ih } };
}
// Greedy wrap. Returns null when a single word is wider than the line.
export function wrap(text, width, measure) {
  const lines = []; let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (measure(word) > width) return null;
    const next = line ? line + ' ' + word : word;
    if (measure(next) <= width) line = next; else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}
// Finds the largest headline that fits with the button, at 11px or more. measure(text, px, bold) gives a width.
export function fitCopy({ headline, button }, box, margin, measure) {
  const w = box.w - margin * 2, h = box.h - margin * 2;
  if (w <= 0 || h <= 0) return { fits: false, lines: [], size: 0, button: null };
  const wide = box.w / box.h > 3.2;
  // The button shrinks to 10px at most, and leaves room for the headline beside it.
  let bs = button ? clamp(Math.round(Math.min(box.w, box.h) * 0.13), 11, 18) : 0;
  const bw = (px) => Math.ceil(measure(button, px, true) + px * 1.4), maxW = wide && headline ? w * 0.58 : w;
  while (bs > 10 && bw(bs) > maxW) bs--;
  const b = button ? { size: bs, w: bw(bs), h: Math.min(Math.round(bs * 2.2), h) } : null;
  const gap = b && headline ? Math.max(8, Math.round(bs * 0.8)) : 0;
  const room = wide ? { w: w - (b ? b.w + gap : 0), h } : { w, h: h - (b ? b.h + gap : 0) };
  if (b && (b.w > w || b.size * 1.3 > b.h)) return { fits: false, lines: [], size: 0, button: null, wide };
  if (!headline) return { fits: true, lines: [], size: 0, button: b, wide, gap };
  for (let size = Math.floor(clamp(Math.min(box.w * 0.22, box.h * 0.62), 11, 72)); size >= 11; size--) {
    const lines = room.w > 0 ? wrap(headline, room.w, (t) => measure(t, size, true)) : null;
    if (lines && lines.length * size * 1.12 <= room.h) return { fits: true, lines, size, button: b, wide, gap };
  }
  return { fits: false, lines: [], size: 0, button: b, wide, gap };
}

export function weigh(bytes, limitKb) {
  const kb = bytes / 1000, text = kb < 100 ? kb.toFixed(1) : String(Math.round(kb));
  return { text: `${text} kB`, over: limitKb ? kb > limitKb : false };
}
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const textOn = (hex) => (contrast(hex, '#ffffff') >= 4.5 ? '#ffffff' : '#000000');

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(bytes) { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
// Uncompressed zip. Images are compressed already. files: [{ name, bytes }]
export function zip(files) {
  const parts = [], central = []; let at = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), crc = crc32(f.bytes), n = f.bytes.length;
    // version, UTF-8 flag, stored, time 00:00, date 1 January 1980
    const common = (v) => { v.u16(20); v.u16(0x800); v.u16(0); v.u16(0); v.u16(0x21); v.u32(crc); v.u32(n); v.u32(n); v.u16(name.length); v.u16(0); };
    const local = record(30, (v) => { v.u32(0x04034b50); common(v); });
    central.push(record(46, (v) => { v.u32(0x02014b50); v.u16(20); common(v); v.u16(0); v.u16(0); v.u16(0); v.u32(0); v.u32(at); }), name);
    parts.push(local, name, f.bytes); at += 30 + name.length + n;
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const end = record(22, (v) => { v.u32(0x06054b50); v.u16(0); v.u16(0); v.u16(files.length); v.u16(files.length); v.u32(size); v.u32(at); v.u16(0); });
  const all = [...parts, ...central, end], out = new Uint8Array(at + size + 22); let o = 0;
  for (const p of all) { out.set(p, o); o += p.length; }
  return out;
}
function record(len, fill) { const b = new Uint8Array(len), d = new DataView(b.buffer); let o = 0; fill({ u16: (x) => { d.setUint16(o, x, true); o += 2; }, u32: (x) => { d.setUint32(o, x, true); o += 4; } }); return b; }
