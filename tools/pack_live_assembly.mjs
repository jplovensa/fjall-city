// Pass the rigged workshop geometry, Sam's unpacked GLB and a destination.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, resample } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const [workshopPath, donorPath, destination] = process.argv.slice(2);
if (!destination) throw new Error("Pass the workshop geometry, donor and destination.");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
});
const workshop = await io.read(workshopPath);
const donor = await io.read(donorPath);
const root = workshop.getRoot();
for (const animation of root.listAnimations()) animation.dispose();

for (const [label, name] of [["lead", "Panel installer rig"], ["mate", "Assembly technician rig"]]) {
  const worker = root.listNodes().find(node => node.getName() === name);
  const joints = new Map();
  worker.traverse(node => joints.set(node.getName(), node));
  for (const [clip, source] of [["idle", "Idle_Standing"], ["walk", "Walk_Relaxed"]]) {
    const motion = donor.getRoot().listAnimations().find(animation => animation.getName() === source);
    const animation = workshop.createAnimation(label + ":" + clip);
    for (const channel of motion.listChannels()) {
      const joint = joints.get(channel.getTargetNode().getName());
      if (!joint) continue;
      const sampler = channel.getSampler();
      const copy = accessor => workshop.createAccessor().setType(accessor.getType())
        .setBuffer(root.listBuffers()[0]).setArray(accessor.getArray().slice());
      const track = workshop.createAnimationSampler().setInterpolation(sampler.getInterpolation())
        .setInput(copy(sampler.getInput())).setOutput(copy(sampler.getOutput()));
      animation.addSampler(track);
      animation.addChannel(workshop.createAnimationChannel().setTargetNode(joint)
        .setTargetPath(channel.getTargetPath()).setSampler(track));
    }
  }
}
await workshop.transform(resample(), dedup(), prune());
await io.write(destination, workshop);
