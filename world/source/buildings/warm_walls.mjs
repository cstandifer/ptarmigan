// Softer, warmer walls (Caitlin 12-11: "too contrasted ... needs a warmer tint", then "contrast is still off ...
// slightly warmer"): pulls the wall colour map toward its own average (contrast x0.55), darkens it 5 % and warms
// it (red +8 %, blue -14 %). Wall colour maps only.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inp, out, k = '0.55'] = process.argv;
const K = Number(k);
const doc = await io.read(inp);
for (const t of doc.getRoot().listTextures()) {
  if (!/walls_albedo/.test(t.getName())) continue;
  const img = sharp(Buffer.from(t.getImage()));
  const st = await img.stats();
  const mean = st.channels.slice(0, 3).map((c) => c.mean);
  const buf = await sharp(Buffer.from(t.getImage()))
    .linear([K, K, K], mean.map((m) => m * (1 - K)))
    .recomb([[1.08 * 0.95, 0, 0], [0, 0.95, 0], [0, 0, 0.86 * 0.95]])
    .jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  console.log(t.getName(), 'mean', mean.map((m) => m | 0).join(','));
  t.setImage(buf);
}
await io.write(out, doc);
