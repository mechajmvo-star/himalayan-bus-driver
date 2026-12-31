"""Seamless Himalayan hillside texture: lush grass, dark forest patches, earth slips and rock strata.

Writes the three terrain maps that world.ts loads:
  mountain_terrain.png             (colour, 1024, sRGB)
  mountain_terrain_normal.data.png (tangent-space normal, 512)
  mountain_terrain_roughness.data.png (roughness in grey, 512)
Spectral (FFT) noise is periodic, so the tile repeats without visible seams.
"""
import sys
import numpy as np
from PIL import Image

OUT = sys.argv[1]
N = 1024
rng = np.random.default_rng(20261231)


def spectral(beta, aniso=(1.0, 1.0)):
    """Periodic noise with a 1/f^beta power spectrum, normalised to 0..1. aniso stretches features."""
    fx = np.fft.fftfreq(N)[None, :] * aniso[0]
    fy = np.fft.fftfreq(N)[:, None] * aniso[1]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    amp = 1.0 / (f ** beta)
    amp[0, 0] = 0.0
    field = np.real(np.fft.ifft2((rng.standard_normal((N, N)) + 1j * rng.standard_normal((N, N))) * amp))
    field -= field.min()
    field /= field.max() + 1e-9
    return field.astype(np.float32)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    return a * (1.0 - t[..., None]) + b * t[..., None]


# Broad shading, forest and earth patches (muted, so the hills read as Himalayan rather than lawn)
h_large = spectral(2.6)
h_mid = spectral(2.2)
forest = spectral(2.0)
earth = spectral(2.0)
strata = spectral(1.8, aniso=(1.0, 0.22))  # stretched along y: thin horizontal rock bands in texture space

forest_m = smoothstep(0.56, 0.82, forest) * 0.8
earth_m = smoothstep(0.70, 0.84, earth) * 0.75
rock_m = smoothstep(0.66, 0.76, strata * 0.7 + h_mid * 0.3) * smoothstep(0.30, 0.70, h_large + 0.15)


def solid(rgb):
    return np.broadcast_to(np.array(rgb, np.float32), (N, N, 3)).copy()


base = mix(solid((0.27, 0.36, 0.21)), solid((0.36, 0.45, 0.25)), smoothstep(0.30, 0.72, h_mid))
base = mix(base, solid((0.17, 0.25, 0.15)), forest_m)
base = mix(base, solid((0.42, 0.36, 0.25)), earth_m)
base = mix(base, mix(solid((0.36, 0.34, 0.31)), solid((0.55, 0.53, 0.48)), strata), rock_m)

# Scattered tufts: shrub clumps, grass tufts, dry patches and dark bushes, wrapped so the tile repeats seamlessly
def tuft_layer(count, rmin, rmax, palette, weights, seed_shift):
    acc = np.zeros((N, N, 3), np.float32)
    cover = np.zeros((N, N), np.float32)
    xs = rng.integers(0, N, count)
    ys = rng.integers(0, N, count)
    rs = np.clip(np.round(rng.uniform(rmin, rmax, count)).astype(int), 1, 8)
    cols = np.array(palette, np.float32)[rng.choice(len(palette), count, p=weights)]
    cols = cols * (0.88 + 0.24 * rng.random((count, 1)).astype(np.float32))
    for r in np.unique(rs):
        sel = rs == r
        offs = [(dy, dx) for dy in range(-r, r + 1) for dx in range(-r, r + 1) if dx * dx + dy * dy <= r * r + 0.5]
        off = np.array(offs)
        yy = (ys[sel][:, None] + off[None, :, 0]) % N
        xx = (xs[sel][:, None] + off[None, :, 1]) % N
        c = np.repeat(cols[sel][:, None, :], off.shape[0], axis=1)
        np.add.at(acc, (yy.ravel(), xx.ravel()), c.reshape(-1, 3))
        np.add.at(cover, (yy.ravel(), xx.ravel()), 1.0)
    avg = acc / np.maximum(cover, 1.0)[..., None]
    w = np.clip(cover, 0.0, 1.0)[..., None] * 0.9
    return avg, w[..., 0]


tuft_avg, tuft_w = tuft_layer(
    11000, 2.5, 6.0,
    [(0.30, 0.42, 0.20), (0.22, 0.33, 0.16), (0.44, 0.52, 0.28), (0.52, 0.47, 0.30), (0.13, 0.22, 0.12)],
    [0.30, 0.25, 0.20, 0.10, 0.15], 0)
speck_avg, speck_w = tuft_layer(
    30000, 1.0, 1.4,
    [(0.55, 0.62, 0.36), (0.12, 0.20, 0.10), (0.62, 0.58, 0.40)],
    [0.45, 0.35, 0.20], 1)
base = base * (1.0 - tuft_w[..., None]) + tuft_avg * tuft_w[..., None]
base = base * (1.0 - speck_w[..., None] * 0.6) + speck_avg * speck_w[..., None] * 0.6
grain = spectral(0.5)
shade = 0.72 + 0.50 * h_large
grain_mod = 0.94 + 0.10 * grain
color = np.clip(base * shade[..., None] * grain_mod[..., None], 0.0, 1.0)
Image.fromarray((color * 255).astype(np.uint8), 'RGB').save(OUT + '/mountain_terrain.png', optimize=True)
speck = speck_w

# Height for the normal map: rock stands proud, grass and forest sit lower, grain adds micro relief
height = 0.30 * h_mid + 0.55 * rock_m + 0.12 * grain + 0.25 * tuft_w + 0.10 * speck_w - 0.25 * forest_m
gy, gx = np.gradient(height)
strength = 9.0
nx = -gx * strength
ny = -gy * strength
nz = np.ones_like(nx)
norm = np.sqrt(nx * nx + ny * ny + nz * nz)
nrm = np.stack([nx / norm, ny / norm, nz / norm], axis=-1) * 0.5 + 0.5
normal_img = Image.fromarray((nrm * 255).astype(np.uint8), 'RGB').resize((512, 512), Image.LANCZOS)
normal_rgba = Image.new('RGBA', normal_img.size, (0, 0, 0, 255))
normal_rgba.paste(normal_img)
normal_rgba.save(OUT + '/mountain_terrain_normal.data.png', optimize=True)

# Roughness: grass and forest are matte, rock and earth a little glossier when they are dry
rough = 0.90 - 0.14 * rock_m - 0.04 * earth_m + 0.04 * (tuft_w - 0.5)
rough = np.clip(rough, 0.0, 1.0)
rough_img = Image.fromarray((rough * 255).astype(np.uint8), 'L').resize((512, 512), Image.LANCZOS).convert('RGB')
rough_rgba = Image.new('RGBA', rough_img.size, (0, 0, 0, 255))
rough_rgba.paste(rough_img)
rough_rgba.save(OUT + '/mountain_terrain_roughness.data.png', optimize=True)

print('mean colour', np.round(color.reshape(-1, 3).mean(0), 3), 'rock', round(float(rock_m.mean()), 3), 'forest', round(float(forest_m.mean()), 3), 'tufts', round(float(tuft_w.mean()), 3))
