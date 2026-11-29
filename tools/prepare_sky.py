"""Create an original Radiance panorama for game lighting and reflections."""
import math
import sys
import numpy as np

w, h = 512, 256
x = (np.arange(w) + .5) / w
y = (np.arange(h) + .5) / h
longitude, latitude = np.meshgrid(x * math.tau, (.5 - y) * math.pi)
height = np.sin(latitude)
t = np.maximum(0, height)[..., None] ** .42
sky = np.array([.65, .78, .84]) * (1 - t) + np.array([.085, .30, .66]) * t
cloud = np.clip(np.sin(longitude * 5 + latitude * 12 + np.sin(longitude * 3)) * .38 +
                np.cos(longitude * 13 - latitude * 16) * .22 + np.sin(longitude * 21 + latitude * 42) * .10 - .15, 0, 1)
cloud *= np.clip(height * 7, 0, 1) * np.exp(-np.square((height - .19) * 3.5))
sky = sky * (1 - cloud[..., None] * .8) + cloud[..., None] * np.array([.95, .94, .89])
theta, phi = 3.82, .43
dot = np.sin(latitude) * math.sin(phi) + np.cos(latitude) * math.cos(phi) * np.cos(longitude - theta)
sky += np.exp((np.minimum(dot, 1) - 1) * 67)[..., None] * np.array([.75, .45, .16])
dark = np.clip(-height * 7, 0, 1)[..., None]
sky = sky * (1 - dark) + dark * np.array([.13, .19, .16])
peak = np.max(sky, axis=-1)
fraction, exponent = np.frexp(peak)
rgb = np.clip(sky * (256 * fraction / peak)[..., None], 0, 255).astype(np.uint8)
rgbe = np.concatenate((rgb, (exponent + 128).astype(np.uint8)[..., None]), axis=-1)
with open(sys.argv[1], "wb") as file:
    file.write(f"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {h} +X {w}\n".encode())
    for row in rgbe:
        file.write(bytes([2, 2, w >> 8, w & 255]))
        for channel in row.T:
            for start in range(0, w, 128):
                segment = channel[start:start + 128].tobytes()
                file.write(bytes([len(segment)]) + segment)
