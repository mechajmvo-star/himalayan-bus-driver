import os
import wave
import numpy as np

os.makedirs("assets/audio", exist_ok=True)
SR = 22050


def save_wav(path, samples):
    samples = np.clip(samples, -1.0, 1.0)
    pcm = (samples * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


rng = np.random.default_rng(42)

# 1. Iconic Nepali Mountain Multi-Tone Bus Air Horn (brassy rhythmic dual-horn)
t = np.linspace(0, 0.92, int(SR * 0.92), endpoint=False)
# Two quick rhythmic blasts typical of Nepali highway buses
env1 = np.where(t < 0.28, np.minimum(1.0, t / 0.02) * np.minimum(1.0, (0.28 - t) / 0.04), 0.0)
t2 = np.maximum(0.0, t - 0.34)
env2 = np.where(t >= 0.34, np.minimum(1.0, t2 / 0.025) * np.minimum(1.0, (0.92 - t) / 0.10), 0.0)
env = env1 + env2
f1 = np.where(t < 0.34, 392.0, 440.0)
f2 = np.where(t < 0.34, 493.88, 554.37)
horn = (
    0.40 * np.sin(2 * np.pi * f1 * t)
    + 0.34 * np.sin(2 * np.pi * f2 * t)
    + 0.18 * np.sin(2 * np.pi * f1 * 2.0 * t)
    + 0.12 * np.sin(2 * np.pi * f2 * 2.0 * t)
)
horn = np.tanh(horn * 1.9) * env * 0.78
save_wav("assets/audio/sfx_horn.wav", horn)

# 2. Mechanical Heavy Bus Gear Shift Clunk
t = np.linspace(0, 0.20, int(SR * 0.20), endpoint=False)
click1 = np.exp(-t * 42) * np.sin(2 * np.pi * 155 * t) * 0.65
tg2 = np.maximum(0, t - 0.065)
click2 = (t >= 0.065) * np.exp(-tg2 * 52) * (np.sin(2 * np.pi * 235 * tg2) * 0.55 + rng.normal(0, 0.24, len(t)))
save_wav("assets/audio/sfx_gear.wav", (click1 + click2) * 0.85)

# 3. Pneumatic Bus Door Hiss & Latch
t = np.linspace(0, 0.58, int(SR * 0.58), endpoint=False)
noise = rng.normal(0, 1.0, len(t))
hp = np.diff(noise, prepend=0)
env = np.minimum(1.0, t / 0.04) * np.exp(-t * 3.3)
thump = np.exp(-np.maximum(0, t - 0.40) * 35) * (t >= 0.40) * np.sin(2 * np.pi * 92 * t) * 0.52
save_wav("assets/audio/sfx_door.wav", (hp * env * 0.38 + thump) * 0.82)

# 4. Impact / Crash Thud
t = np.linspace(0, 0.44, int(SR * 0.44), endpoint=False)
sub = np.exp(-t * 13) * np.sin(2 * np.pi * (95 * np.exp(-t * 5)) * t)
crunch = np.exp(-t * 17) * rng.normal(0, 0.48, len(t))
save_wav("assets/audio/sfx_crash.wav", np.tanh((sub + crunch) * 1.45) * 0.85)

# 5. Fare / Cash Coin Chime
t = np.linspace(0, 0.45, int(SR * 0.45), endpoint=False)
c1 = np.exp(-t * 12) * np.sin(2 * np.pi * 1046.5 * t)
tc2 = np.maximum(0, t - 0.11)
c2 = (t >= 0.11) * np.exp(-tc2 * 10) * np.sin(2 * np.pi * 1318.5 * tc2)
save_wav("assets/audio/sfx_cash.wav", (c1 * 0.45 + c2 * 0.55) * 0.76)

# 6. UI Button Click
t = np.linspace(0, 0.07, int(SR * 0.07), endpoint=False)
ui = np.exp(-t * 75) * np.sin(2 * np.pi * 680 * t) * 0.55
save_wav("assets/audio/sfx_click.wav", ui)

# 7. Pneumatic Air-Brake Release Hiss
t = np.linspace(0, 0.36, int(SR * 0.36), endpoint=False)
bnoise = np.diff(rng.normal(0, 1.0, len(t)), prepend=0)
benv = np.minimum(1.0, t / 0.02) * np.exp(-t * 7.5)
save_wav("assets/audio/sfx_brake.wav", bnoise * benv * 0.45)

print("Generated 7 layered WAV SFX under assets/audio/")
