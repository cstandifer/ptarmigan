// Meshy cows for the game (her pick 12-11: shrink to 2K): every texture to 2048 JPEG (normal maps q92, others q85).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inp, out] = process.argv;
const doc = await io.read(inp);
const normals = new Set();
for (const m of doc.getRoot().listMaterials()) if (m.getNormalTexture()) normals.add(m.getNormalTexture());
for (const t of doc.getRoot().listTextures()) {
  const q = normals.has(t) ? 92 : 85;
  const buf = await sharp(Buffer.from(t.getImage())).resize(2048, 2048, { fit: 'fill' }).jpeg({ quality: q, mozjpeg: true }).toBuffer();
  t.setImage(buf).setMimeType('image/jpeg').setURI('');
}
await io.write(out, doc);
