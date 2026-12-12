import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, inp, out] = process.argv;
const doc = await io.read(inp);
for (const n of doc.getRoot().listNodes()) if (!n.getName().startsWith('inn_')) n.dispose();
await doc.transform(prune());
await io.write(out, doc);
