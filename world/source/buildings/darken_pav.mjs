// Pavilion: game light lifts the baked wood a lot, so darken the wall atlas (wood + stone base) by k.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inp, out, k = '0.72', kd = '0.85'] = process.argv;
const doc = await io.read(inp);
for (const t of doc.getRoot().listTextures()) {
  const n = t.getName() || '';
  const f = /walls_albedo/.test(n) ? +k : /detail_albedo/.test(n) ? +kd : null;
  if (!f) continue;
  const buf = await sharp(Buffer.from(t.getImage())).linear(f, 0).jpeg({ quality: 85, mozjpeg: true }).toBuffer();
  t.setImage(buf); console.log(n, 'x', f);
}
await io.write(out, doc);
