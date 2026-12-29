import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, cropFor, checkArea, arrange, wrap, fitCopy, weigh, crc32, zip, contrast, textOn } from '../core.js';
const measure = (t, px) => t.length * px * 0.55;

test('sizes are unique and include the common ones', () => {
  const ids = SIZES.map((s) => s.id); assert.equal(new Set(ids).size, ids.length);
  for (const id of ['300x250', '728x90', '160x600', '320x50', '300x600', '970x250']) assert.ok(ids.includes(id), id);
});
test('crops keep the ad shape and stay inside the image', () => {
  for (const s of SIZES) for (const [W, H] of [[4000, 3000], [500, 2000], [100, 100], [3000, 10]]) for (const f of [-1, 0, 0.3, 1, 2]) {
    const c = cropFor(W, H, s.w, s.h, f, f);
    assert.ok(Math.abs(c.sw / c.sh - s.w / s.h) < 1e-6);
    assert.ok(c.sx >= 0 && c.sy >= 0 && c.sx + c.sw <= W + 1e-6 && c.sy + c.sh <= H + 1e-6);
  }
  assert.throws(() => cropFor(0, 10, 1, 1), /above zero/); assert.throws(() => cropFor(NaN, 10, 1, 1), /above zero/);
});
test('focus moves the crop', () => {
  assert.deepEqual(cropFor(1000, 500, 100, 100, 0.5, 0.5), { sx: 250, sy: 0, sw: 500, sh: 500, scale: 0.2 });
  assert.equal(cropFor(1000, 500, 100, 100, 0, 0.5).sx, 0); assert.equal(cropFor(1000, 500, 100, 100, 1, 0.5).sx, 500);
});
test('safe area: clear, tight and cut', () => {
  const c = cropFor(1000, 500, 100, 100, 0.5, 0.5), at = (w, h, m) => checkArea(c, 1000, 500, { x: 0.5, y: 0.5, w, h }, m);
  assert.equal(at(0.2, 0.4, 10), 'clear'); assert.equal(at(0.48, 0.4, 10), 'tight'); assert.equal(at(0.6, 0.4, 10), 'cut'); assert.equal(at(0.5, 1, 0), 'clear');
});
test('picture and text regions fill the ad without overlap', () => {
  for (const s of SIZES) {
    const { image, text } = arrange(s.w, s.h, true, true);
    assert.equal(image.w * image.h + text.w * text.h, s.w * s.h, s.id); assert.ok(text.x === image.w || text.y === image.h);
  }
  assert.equal(arrange(300, 250, true, false).text, null); assert.equal(arrange(300, 250, false, true).image, null);
});
test('wrapping keeps every word or refuses', () => {
  assert.deepEqual(wrap('one two three', 7, (t) => t.length), ['one two', 'three']);
  assert.equal(wrap('extraordinary', 5, (t) => t.length), null); assert.deepEqual(wrap('  ', 5, (t) => t.length), []);
});
test('fitted copy stays inside its box and keeps all words', () => {
  const copy = { headline: 'Fresh bread every morning', button: 'See times' };
  for (const s of SIZES) {
    const box = { x: 0, y: 0, w: s.w, h: s.h }, r = fitCopy(copy, box, 8, measure);
    assert.ok(r.fits, s.id); assert.equal(r.lines.join(' '), copy.headline); assert.ok(r.size >= 11);
    const width = Math.max(...r.lines.map((l) => measure(l, r.size))), height = r.lines.length * r.size * 1.12;
    if (r.wide) assert.ok(width + r.gap + r.button.w <= s.w - 16 + 1e-6 && height <= s.h - 16);
    else assert.ok(height + r.gap + r.button.h <= s.h - 16 + 1e-6 && width <= s.w - 16);
  }
});
test('copy that cannot fit says so', () => {
  assert.equal(fitCopy({ headline: 'word '.repeat(80) }, { w: 320, h: 50 }, 8, measure).fits, false);
  assert.equal(fitCopy({ headline: 'x', button: 'b'.repeat(90) }, { w: 120, h: 600 }, 8, measure).fits, false);
  assert.equal(fitCopy({ headline: 'x' }, { w: 10, h: 10 }, 8, measure).fits, false);
});
test('weight', () => {
  assert.deepEqual(weigh(150000, 150), { text: '150 kB', over: false }); assert.equal(weigh(150001, 150).over, true); assert.deepEqual(weigh(1234), { text: '1.2 kB', over: false });
});
test('button text contrast', () => { for (const c of ['#ffffff', '#000000', '#777777', '#ff0000', '#ffd400']) assert.ok(contrast(c, textOn(c)) >= 4.5); });
test('zip records', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const z = zip([{ name: 'a.txt', bytes: new TextEncoder().encode('hello') }, { name: 'b.bin', bytes: new Uint8Array(3) }]), d = new DataView(z.buffer), end = z.length - 22;
  assert.equal(d.getUint32(0, true), 0x04034b50); assert.equal(d.getUint32(end, true), 0x06054b50); assert.equal(d.getUint16(end + 10, true), 2);
  assert.equal(d.getUint32(d.getUint32(end + 16, true), true), 0x02014b50); assert.equal(zip([]).length, 22);
});
