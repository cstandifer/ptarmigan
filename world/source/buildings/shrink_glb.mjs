// Shrinks the refuge GLB textures after a Blender export (kept: wall colour and detail colour at 4096;
// roughness and wall normals to 2048; the flat detail normal to 512).
// Run once: npm i @gltf-transform/core @gltf-transform/extensions sharp
// Then: node shrink_glb.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inp, out] = process.argv;
const doc = await io.read(inp);
for (const t of doc.getRoot().listTextures()) {
  const n = t.getName() || t.getURI();
  let size = null, q = 85;
  if (/detail_normal/.test(n)) size = 512;          // flat: no real detail
  else if (/_rough/.test(n)) size = 2048;
  else if (/detail_albedo/.test(n)) size = 4096;
  else if (/walls_albedo/.test(n)) size = 4096;
  else if (/walls_normal/.test(n)) size = 2048;
  if (/_normal/.test(n)) q = 90;
  const img = sharp(Buffer.from(t.getImage()));
  const buf = await img.resize(size, size, { fit: 'fill' }).jpeg({ quality: q, mozjpeg: true }).toBuffer();
  console.log(n, (t.getImage().length/1e3|0)+'kB ->', (buf.length/1e3|0)+'kB', size);
  t.setImage(buf).setMimeType('image/jpeg');
}
await io.write(out, doc);
