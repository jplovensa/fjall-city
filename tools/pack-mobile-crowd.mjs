import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
});

for (const name of ["maya","sam","harper","jordan","worker"]) {
  const source = `public/assets/crowd-${name}`;
  const model = await io.read(source + ".glb");
  const root = model.getRoot();
  // Street animation uses the idle tracks as its base pose and solves contact in Babylon.
  for (const clip of root.listAnimations()) if (clip.getName() !== "idle") clip.dispose();
  await model.transform(prune(), weld(), simplify({ simplifier:MeshoptSimplifier, ratio:.68, error:.0012 }));
  for (const texture of root.listTextures()) {
    const data = texture.getImage();
    const alpha = root.listMaterials().some(m => m.getBaseColorTexture() === texture && m.getAlphaMode() !== "OPAQUE");
    const image = sharp(data).resize({
      width:512, height:512, fit:"inside", withoutEnlargement:true,
    });
    if (alpha) image.png({ compressionLevel:9, palette:true, colours:160, quality:88 });
    else image.removeAlpha().jpeg({ quality:81, mozjpeg:true });
    const output = await image.toBuffer();
    if (output.length < data.length) texture.setImage(output).setMimeType(alpha ? "image/png" : "image/jpeg");
  }
  await model.transform(dedup(), meshopt({ encoder:MeshoptEncoder, level:"medium" }));
  await io.write(join(process.argv[2] ?? "dist/assets", `crowd-${name}-mobile.glb`), model);
}
