"""Pack the downloaded CC0 surface maps for real-time PBR shading.

Use the Poly Haven and ambientCG source names from ASSET_CREDITS.md in the
input folder. The output contains browser-sized albedo, normals and ARM maps.
"""
import io
import math
import random
import sys
import zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

source, output = map(Path, sys.argv[1:])
output.mkdir(parents=True, exist_ok=True)
def ph(asset, key):
    return Image.open(source / asset / "textures" / f"{asset}_{key}_1k.jpg").convert("RGB")

def write(img, name, width=640, quality=88):
    img.thumbnail((width, width), Image.Resampling.LANCZOS)
    img.save(output / f"{name}.webp", quality=quality, method=6)

for prefix, asset, d, n, arm in [
    ("asphalt", "asphalt_02", "diff", "nor_gl", "rough"),
    ("rock", "rocky_terrain_02", "diff", "nor_gl", "arm"),
    ("concrete", "concrete_wall_008", "diff", "nor_gl", "arm"),
]:
    write(ph(asset, d), prefix + "-albedo", 768)
    write(ph(asset, n), prefix + "-normal", 640, 91)
    packed = ph(asset, arm)
    if arm == "rough":
        grey = packed.convert("L")
        packed = Image.merge("RGB", (Image.new("L", grey.size, 255), grey, Image.new("L", grey.size, 0)))
    write(packed, prefix + "-arm", 512)

with zipfile.ZipFile(source / "grass.zip") as archive:
    def ac(channel):
        filename = next(name for name in archive.namelist() if f"_{channel}." in name)
        return Image.open(io.BytesIO(archive.read(filename)))
    write(ac("Color").convert("RGB"), "meadow-albedo", 768)
    write(ac("NormalGL").convert("RGB"), "meadow-normal", 512, 92)
    roughness = ac("Roughness").convert("L")
    write(Image.merge("RGB", (Image.new("L", roughness.size, 255), roughness, Image.new("L", roughness.size, 0))), "meadow-arm", 512)

rng = random.Random(281)
photos = ph("island_tree_02", "leaves_diff").convert("RGBA")
photos.putalpha(Image.open(source / "leaves-alpha.png").convert("L"))
from scipy import ndimage
alpha = np.asarray(photos.getchannel("A")) > 100
components, _ = ndimage.label(alpha)
leaves = []
for sl in ndimage.find_objects(components):
    if not sl or (sl[0].stop-sl[0].start)*(sl[1].stop-sl[1].start) < 5500:
        continue
    leaves.append(photos.crop((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop)))
if len(leaves) < 5:
    raise RuntimeError("The leaf atlas must contain individual photographs")

spray = Image.new("RGBA", (512, 512))
ink = ImageDraw.Draw(spray)
ink.line([(95, 447), (204, 313), (271, 183), (377, 56)], fill=(100, 100, 49, 255), width=4)
for _ in range(77):
    longitudinal = rng.uniform(.12, .96)
    radial = (rng.random() ** .76) * math.sin(longitudinal * math.pi) * rng.choice([-1, 1])
    x = 105 + 262 * longitudinal + 183 * radial
    y = 455 - 380 * longitudinal + 43 * radial
    leaf = leaves[rng.randrange(len(leaves))].copy()
    length = int(rng.uniform(51, 145))
    leaf.thumbnail((int(length * .66), length), Image.Resampling.LANCZOS)
    leaf = leaf.rotate(-33 + radial * 125 + rng.uniform(-45, 45), resample=Image.Resampling.BICUBIC, expand=True)
    spray.alpha_composite(leaf, (round(x - leaf.width / 2), round(y - leaf.height / 2)))
write(spray, "foliage", 512, 90)

# Build a textured compound frond with photographed leaflets, using a different
# silhouette for the palm mesh. The vertex profile supplies the frond curvature.
frond = Image.new("RGBA", (512, 512))
ink = ImageDraw.Draw(frond)
ink.line([(254, 508), (262, 290), (257, 28)], fill=(109, 113, 59, 255), width=5)
base_leaf = leaves[0]
for i in range(19):
    t = i / 19
    y = round(447 - t * 401)
    reach = math.sin((t * .85 + .1) * math.pi)
    for side in (-1, 1):
        length = int((45 + 137 * reach) * rng.uniform(.88, 1.11))
        leaflet = base_leaf.resize((max(9, round(19 * reach)), length), Image.Resampling.LANCZOS)
        leaflet = leaflet.rotate(side * (55 + t * 17), expand=True, resample=Image.Resampling.BICUBIC)
        frond.alpha_composite(leaflet, (round(255 - (leaflet.width - 5 if side > 0 else 5)), y - 55))
write(frond, "palm-frond", 512, 88)

# Small cellular impressions for EPS display panels, kept separate from the
# neutral base colour to retain the subtle finish of white EPS.
height = Image.new("L", (256, 256), 172)
draw = ImageDraw.Draw(height)
for i in range(1600):
    x, y, radius = rng.randint(-5, 260), rng.randint(-5, 260), rng.randint(2, 7)
    draw.ellipse((x-radius, y-radius, x+radius, y+radius), fill=rng.randrange(168, 235), outline=rng.randrange(121, 172))
p = np.asarray(height, dtype=float) / 255
dx = (np.roll(p, 1, 1) - np.roll(p, -1, 1)) * .38
dy = (np.roll(p, 1, 0) - np.roll(p, -1, 0)) * .38
n = np.stack((dx, dy, np.ones_like(dx)), axis=-1)
n /= np.linalg.norm(n, axis=-1)[..., None]
write(Image.fromarray(np.uint8(255*(n*.5+.5))), "eps-normal", 256, 95)

# Fine standing seams on folded-metal roofs. On Shelter of Sky the seams are
# modelled, so its coated surface only receives the Blender metal roughness.
x = (np.arange(128) + .5)/128
profile = .59*np.exp(-((np.minimum(x,1-x)-.034)/.016)**2)
du = np.roll(profile,1) - np.roll(profile,-1)
ribs = np.tile(du, (128,1))
normal = np.stack((ribs,np.zeros_like(ribs),np.ones_like(ribs)),axis=-1)
normal /= np.linalg.norm(normal,axis=-1)[...,None]
write(Image.fromarray(np.uint8(255*(normal*.5+.5))), "roof-seam-normal", 128, 96)
