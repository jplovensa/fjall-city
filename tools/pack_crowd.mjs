// Pass a directory containing the CC0 Maya, Sam, Harper and optional Jordan locomotion GLBs
// (maya.glb, sam.glb, harper.glb, jordan.glb). Texture packing requires Pillow.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [source, ...requested] = process.argv.slice(2);
if (!source) throw new Error("Pass the directory of locomotion source GLBs.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
});
const resizeTexture = `
import io, sys
from PIL import Image
image = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA')
image.thumbnail((int(sys.argv[1]), int(sys.argv[1])), Image.Resampling.LANCZOS)
if sys.argv[2] == 'alpha' and image.getchannel('A').getextrema()[0] < 255:
    image.save(sys.stdout.buffer, 'PNG', optimize=True)
else:
    image.convert('RGB').save(sys.stdout.buffer, 'JPEG', quality=87, optimize=True)
`;

for (const name of requested.length ? requested : ["maya", "sam", "harper", "worker"]) {
  const worker = name === "worker";
  const model = await io.read(worker ? "public/assets/assembly-workshop.glb" : join(source, name + ".glb"));
  const root = model.getRoot();
  if (worker) {
    const scene = root.listScenes()[0];
    const rig = root.listNodes().find(node => node.getName() === "Assembly technician rig");
    const keep = new Set();
    rig.traverse(node => keep.add(node));
    for (const node of root.listNodes()) if (!keep.has(node)) node.dispose();
    scene.addChild(rig);
    rig.setTranslation([0,0,0]).setRotation([0,0,0,1]);
  }
  for (const node of root.listNodes()) {
    if (node.getName() === "Phone") node.dispose();
  }
  const clips = worker ? ["mate:idle", "mate:walk"] : ["Idle_Standing", "Walk_Relaxed"];
  for (const clip of root.listAnimations()) {
    const index = clips.indexOf(clip.getName());
    if (index < 0) clip.dispose();
    else clip.setName(index === 0 ? "idle" : "walk");
  }
  await model.transform(prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: .40, error: .00085 }));
  for (const texture of root.listTextures()) {
    const input = texture.getImage();
    if (input.length < 8192) continue;
    const alpha = root.listMaterials().some(material => material.getBaseColorTexture() === texture &&
      material.getAlphaMode() !== "OPAQUE");
    const resolution = /skinned|freckles|suit/i.test(texture.getName()) ? "1024"
      : /eye|teeth/i.test(texture.getName()) ? "256" : "512";
    const image = execFileSync("python3", ["-c", resizeTexture, resolution, alpha ? "alpha" : "opaque"],
      { input, maxBuffer: 8 * 1024 * 1024 });
    if (image.length < input.length) {
      texture.setImage(image).setMimeType(image[0] === 0x89 ? "image/png" : "image/jpeg");
    }
  }
  await model.transform(dedup(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`public/assets/crowd-${name}.glb`, model);
}
