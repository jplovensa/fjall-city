import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, listTextureSlots, prune, quantize, reorder } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { packRibbonProps } from "./ribbon-props.mjs";

const { values }=parseArgs({options:{
  input:{type:"string",default:"public/assets"},
  output:{type:"string",default:"dist/assets"},
  report:{type:"boolean",default:false},
}});
const input=resolve(values.input), output=resolve(values.output);
if(!values.report&&input===output)throw new Error("Choose an output directory outside the source assets.");
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder,
});
const models=/\.(glb|gltf)$/i;
const images=/\.(png|jpe?g|webp|hdr|ktx2|avif)$/i;
const exactTexture=/normal|metallicRoughness|occlusion|thickness|transmission/i;
const bytes=n=>(n/1048576).toFixed(2)+" MiB";
const rows=[];

async function inventory(dir){
  const files=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,entry.name);
    if(entry.isDirectory())files.push(...await inventory(path));
    else if(entry.isFile())files.push(path);
  }
  return files.sort();
}

async function encode(image, format, limit, exact){
  const source=sharp(image);
  const {width,height}=await source.metadata();
  const resized=Math.max(width,height)>limit;
  if(resized)source.resize(limit,limit,{fit:"inside",withoutEnlargement:true,kernel:sharp.kernel.lanczos3});
  if(format==="webp")source.webp(exact?{lossless:true,effort:4}:{quality:87,alphaQuality:100,effort:4});
  else if(format==="png")source.png({compressionLevel:9});
  else if(format==="jpeg")source.jpeg({quality:85,mozjpeg:true});
  const data=await source.toBuffer();
  return {data,resized,width,height};
}

async function optimizeModel(model){
  // Keep runtime names for paint, exhibit parts, rig targets and surfaces.
  await model.transform(dedup({keepUniqueNames:true}),prune({keepLeaves:true,keepExtras:true}));
  let converted=false;
  for(const texture of model.getRoot().listTextures()){
    const data=texture.getImage();
    const type=texture.getMimeType();
    if(!data||!/^image\/(?:png|jpeg|webp)$/.test(type))continue;
    const exact=listTextureSlots(texture).some(slot=>exactTexture.test(slot));
    const {data:encoded,resized}=await encode(data,"webp",exact?1024:2048,exact);
    if(resized||encoded.length<data.length){
      texture.setImage(encoded).setMimeType("image/webp");
      converted=true;
    }
  }
  if(converted)model.createExtension(EXTTextureWebP).setRequired(true);
  const compressed=model.getRoot().listExtensionsUsed().some(ext=>ext.extensionName==="EXT_meshopt_compression");
  if(!compressed){
    // Keep authored positions to avoid collapsing thin cladding and fittings.
    await model.transform(reorder({encoder:MeshoptEncoder,target:"size"}),
      quantize({pattern:/^(NORMAL|TANGENT|TEXCOORD|COLOR)(_|$)/}));
  }
  model.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
  return model;
}

async function emit(path,data){
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,data);
}

for(const file of await inventory(input)){
  const name=relative(input,file);
  const before=(await stat(file)).size;
  const path=join(output,name);
  if(models.test(name)){
    const model=await io.read(file);
    const textures=model.getRoot().listTextures();
    const sides=textures.map(texture=>Math.max(...(texture.getSize()??[0])));
    let after=before;
    if(!values.report){
      await optimizeModel(model);
      if(name.endsWith(".glb")){
        const optimized=await io.writeBinary(model);
        const useOptimized=optimized.length<before;
        await emit(path,useOptimized?optimized:await readFile(file));
        after=useOptimized?optimized.length:before;
      }else{
        const packed=await io.writeBinary(model);
        await emit(path.replace(/\.gltf$/i,".glb"),packed);
        after=packed.length;
      }
      if(name==="veil-of-light.glb"){
        const ribbon=await packRibbonProps(model,io);
        await emit(join(output,"ribbon-room-props.glb"),ribbon);
        rows.push(["ribbon-room-props.glb",0,ribbon.length,"shared Ribbon Coast furnishing kit"]);
        // Keep furnished props by their authored IDs and retain ancestors for
        // accurate floor-level pivots. The villa shell is not needed here.
        const keep=new Set();
        for(const node of model.getRoot().listNodes())if(node.getExtras().itemId){
          node.traverse(child=>keep.add(child));
          for(let parent=node;parent;parent=parent.getParentNode())keep.add(parent);
        }
        if(!keep.size)throw new Error("No Veil furniture anchors were found.");
        for(const node of model.getRoot().listNodes())if(!keep.has(node))node.dispose();
        await model.transform(prune({keepLeaves:true,keepExtras:true}));
        const props=await io.writeBinary(model);
        await emit(join(output,"veil-pod-props.glb"),props);
        rows.push(["veil-pod-props.glb",0,props.length,"generated from Veil furniture"]);
      }
    }
    rows.push([name,before,after,`${textures.length} embedded textures; max ${Math.max(0,...sides)} px`]);
  }else if(images.test(name)){
    let after=before, details="kept original format";
    const supported=/\.(png|jpe?g|webp)$/i.test(name);
    if(supported){
      const ext=name.split(".").pop().toLowerCase();
      const format=ext==="jpg"?"jpeg":ext;
      const data=await readFile(file);
      const resizeLimit=name.endsWith("solar-courtyard.jpg")?1280:/normal|arm/i.test(name)?1024:2048;
      if(values.report){
        const {width,height}=await sharp(data).metadata();
        details=`${width} × ${height}`;
      }else{
        const packed=await encode(data,format,resizeLimit,/normal|arm/i.test(name));
        const chosen=packed.resized||packed.data.length<before?packed.data:data;
        await emit(path,chosen);
        after=chosen.length;
        details=`${packed.width} × ${packed.height}${packed.resized?" resized":""}`;
      }
    }else if(!values.report)await emit(path,await readFile(file));
    rows.push([name,before,after,details]);
  }else if(!values.report)await emit(path,await readFile(file));
}

// Keep runtime Meshopt decoding entirely local. The checked-in decoder is
// generated from the same project dependency and ships beside the GLBs.
rows.sort((a,b)=>b[1]-a[1]);
for(const [name,before,after,details] of rows)
  console.log(`${name}: ${bytes(before)}${values.report?"":" → "+bytes(after)} (${details})`);
const total=rows.reduce(([a,b],row)=>[a+row[1],b+row[2]],[0,0]);
console.log(`Models and textures: ${bytes(total[0])}${values.report?"":" → "+bytes(total[1])}`);
