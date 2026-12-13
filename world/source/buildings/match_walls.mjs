// Matches the wall colour map to Caitlin's Meshy refuge (12-11, her "ok"): over the wall-like pixels (not red
// paint, not dark), Meshy's albedo averages RGB 170,163,150 with a brightness spread (sd) of 36. This moves our
// wall map's average to that colour and scales its spread to the same sd. Wall colour maps only.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const TARGET = [170, 163, 150], TARGET_SD = 36;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inp, out] = process.argv;
const doc = await io.read(inp);
for (const t of doc.getRoot().listTextures()) {
  if (!/walls_albedo/.test(t.getName())) continue;
  const { data } = await sharp(Buffer.from(t.getImage())).resize(1024, 1024).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0; const s = [0, 0, 0]; let lS = 0, lQ = 0;
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i], g = data[i + 1], b = data[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    if ((mx ? (mx - mn) / mx : 0) > 0.25 || lum < 60) continue;
    n++; s[0] += r; s[1] += g; s[2] += b; lS += lum; lQ += lum * lum;
  }
  const mean = s.map((x) => x / n), sd = Math.sqrt(lQ / n - (lS / n) ** 2), k = TARGET_SD / sd;
  const buf = await sharp(Buffer.from(t.getImage())).removeAlpha()
    .linear([k, k, k], mean.map((m, c) => TARGET[c] - k * m))
    .jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  console.log(t.getName(), 'from', mean.map((m) => m | 0).join(','), 'sd', sd.toFixed(0), 'k', k.toFixed(2));
  t.setImage(buf);
}
await io.write(out, doc);
