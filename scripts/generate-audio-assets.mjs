/**
 * Studio DSP Audio Producer for Jugar Snake ("Laguna Synth" audio identity).
 * Renders original 44.1 kHz stereo float32 WAV masters and encodes lightweight
 * OGG Vorbis (.ogg) + MP3 (.mp3) assets via ffmpeg into apps/site/public/audio/
 * and packages/game/public/audio/.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SR = 44100;
const OUT_DIRS = [
  resolve(process.cwd(), 'apps/site/public/audio'),
  resolve(process.cwd(), 'packages/game/public/audio'),
];

for (const dir of OUT_DIRS) {
  mkdirSync(dir, { recursive: true });
}

// Deterministic PRNG for reproducible analog texture / percussion
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// PolyBLEP anti-aliased correction for band-limited saw/pulse oscillators
function polyBlep(t, dt) {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

// 2-pole Chamberlin State Variable Filter (warm resonant lowpass/bandpass)
function createSVF() {
  let low = 0;
  let band = 0;
  return {
    lp(input, cutoffHz, res = 0.25) {
      const f = Math.min(0.82, 2 * Math.sin((Math.PI * Math.min(cutoffHz, SR * 0.42)) / SR));
      const q = Math.max(0.15, 1 - res * 0.85);
      low += f * band;
      const high = input - low - q * band;
      band += f * high;
      return low;
    },
    bp(input, cutoffHz, qVal = 1.5) {
      const f = Math.min(0.82, 2 * Math.sin((Math.PI * Math.min(cutoffHz, SR * 0.42)) / SR));
      const q = Math.max(0.12, 1 / qVal);
      low += f * band;
      const high = input - low - q * band;
      band += f * high;
      return band;
    },
  };
}

// Stereo Schroeder / Freeverb-style lush room reverb with high-frequency damping
function applyStereoReverb(left, right, wet = 0.22, decay = 0.78, damp = 0.35) {
  const n = left.length;
  const combL = [1116, 1188, 1277, 1356];
  const combR = [1139, 1211, 1300, 1379];
  const apL = [556, 441];
  const apR = [579, 464];

  function processChannel(input, combDelays, apDelays) {
    const wetOut = new Float32Array(n);
    for (const d of combDelays) {
      const buf = new Float32Array(d);
      let idx = 0;
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const y = buf[idx];
        lp = y * (1 - damp) + lp * damp;
        buf[idx] = input[i] + lp * decay;
        wetOut[i] += y * 0.25;
        idx = (idx + 1) % d;
      }
    }
    let sig = wetOut;
    for (const d of apDelays) {
      const buf = new Float32Array(d);
      const next = new Float32Array(n);
      let idx = 0;
      for (let i = 0; i < n; i++) {
        const delayed = buf[idx];
        const inp = sig[i];
        next[i] = -inp * 0.5 + delayed;
        buf[idx] = inp + delayed * 0.5;
        idx = (idx + 1) % d;
      }
      sig = next;
    }
    return sig;
  }

  const rL = processChannel(left, combL, apL);
  const rR = processChannel(right, combR, apR);
  for (let i = 0; i < n; i++) {
    left[i] = left[i] * (1 - wet * 0.35) + rL[i] * wet;
    right[i] = right[i] * (1 - wet * 0.35) + rR[i] * wet;
  }
}

// Tempo-synced stereo ping-pong delay (used on arp & lead bus)
function applyPingPongDelay(left, right, delaySamples, feedback = 0.34, wet = 0.28) {
  const n = left.length;
  const bufL = new Float32Array(delaySamples);
  const bufR = new Float32Array(delaySamples);
  let idx = 0;
  let lpL = 0;
  let lpR = 0;
  for (let i = 0; i < n; i++) {
    const dL = bufL[idx];
    const dR = bufR[idx];
    // Warm analog dark delay filtering
    lpL = dL * 0.55 + lpL * 0.45;
    lpR = dR * 0.55 + lpR * 0.45;
    const inL = left[i];
    const inR = right[i];
    bufL[idx] = inL + lpR * feedback;
    bufR[idx] = inR * 0.6 + lpL * feedback;
    left[i] = inL + lpL * wet;
    right[i] = inR + lpR * wet;
    idx = (idx + 1) % delaySamples;
  }
}

// Mastering chain: DC block + gentle analog warmth + soft-knee peak limiter
function masterStereo(left, right, targetPeak = 0.84, drive = 1.15) {
  const n = left.length;
  // 1-pole DC blocker (~28 Hz) + subtle high-shelf warmth
  let xPrevL = 0;
  let yPrevL = 0;
  let xPrevR = 0;
  let yPrevR = 0;
  const dcR = 0.996;
  let maxAbs = 1e-6;

  for (let i = 0; i < n; i++) {
    const l = left[i] - xPrevL + dcR * yPrevL;
    xPrevL = left[i];
    yPrevL = l;
    const r = right[i] - xPrevR + dcR * yPrevR;
    xPrevR = right[i];
    yPrevR = r;
    left[i] = Math.tanh(l * drive);
    right[i] = Math.tanh(r * drive);
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > maxAbs) maxAbs = a;
  }

  const gain = targetPeak / maxAbs;
  for (let i = 0; i < n; i++) {
    left[i] = Math.max(-0.98, Math.min(0.98, left[i] * gain));
    right[i] = Math.max(-0.98, Math.min(0.98, right[i] * gain));
  }
}

// Write 16-bit stereo PCM WAV buffer
function encodeWav(left, right) {
  const n = left.length;
  const dataBytes = n * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  let off = 44;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  return buf;
}

function writeAssetPair(name, left, right, isMusic = false) {
  const wavTmp = join(OUT_DIRS[0], `${name}.tmp.wav`);
  writeFileSync(wavTmp, encodeWav(left, right));
  const oggPrimary = join(OUT_DIRS[0], `${name}.ogg`);
  const mp3Primary = join(OUT_DIRS[0], `${name}.mp3`);

  // Encode OGG Vorbis (gapless) & MP3 (universal Safari/iOS compatibility)
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-i',
      wavTmp,
      '-c:a',
      'libvorbis',
      '-q:a',
      isMusic ? '4' : '4',
      oggPrimary,
    ],
    { stdio: 'inherit' },
  );
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-i',
      wavTmp,
      '-c:a',
      'libmp3lame',
      '-b:a',
      isMusic ? '128k' : '96k',
      mp3Primary,
    ],
    { stdio: 'inherit' },
  );

  // Mirror into packages/game/public/audio for standalone dev:game
  for (let d = 1; d < OUT_DIRS.length; d++) {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        wavTmp,
        '-c:a',
        'libvorbis',
        '-q:a',
        '4',
        join(OUT_DIRS[d], `${name}.ogg`),
      ],
      { stdio: 'inherit' },
    );
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-i',
        wavTmp,
        '-c:a',
        'libmp3lame',
        '-b:a',
        isMusic ? '128k' : '96k',
        join(OUT_DIRS[d], `${name}.mp3`),
      ],
      { stdio: 'inherit' },
    );
  }

  if (existsSync(wavTmp)) unlinkSync(wavTmp);
  const durSec = (left.length / SR).toFixed(2);
  const oggKb = (statSync(oggPrimary).size / 1024).toFixed(1);
  const mp3Kb = (statSync(mp3Primary).size / 1024).toFixed(1);
  console.log(
    `  ✔ ${name.padEnd(20)} ${durSec.padStart(6)}s | .ogg ${oggKb.padStart(6)} KB | .mp3 ${mp3Kb.padStart(6)} KB`,
  );
}

// ---------- INSTRUMENT SYNTHESIZERS ----------

function addPanSample(L, R, idx, val, pan) {
  if (idx < 0 || idx >= L.length) return;
  const angle = (pan + 1) * 0.25 * Math.PI;
  L[idx] += val * Math.cos(angle);
  R[idx] += val * Math.sin(angle);
}

// 1. Punchy Analog Electronic Kick (TR-808/909 warm hybrid)
function renderKick(L, R, startIdx, amp = 0.72) {
  const len = Math.floor(SR * 0.22);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const freq = 46 + 118 * Math.exp(-t * 36);
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.exp(-t * 14.5) * Math.min(1, t / 0.0025);
    const click = Math.sin(2 * Math.PI * 2400 * t) * Math.exp(-t * 280) * 0.22;
    const sample = Math.tanh((Math.sin(phase) * env + click) * 1.45) * amp;
    addPanSample(L, R, startIdx + i, sample, 0);
  }
}

// 2. Modern Indie-Synthwave Snare / Layered Stereo Clap
function renderSnareClap(L, R, startIdx, amp = 0.42, rng) {
  const len = Math.floor(SR * 0.22);
  const svfL = createSVF();
  const svfR = createSVF();
  let phase = 0;
  const microHits = [0, 0.008, 0.016];
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    // Warm tuned body
    const f = 148 + 72 * Math.exp(-t * 42);
    phase += (2 * Math.PI * f) / SR;
    const body = Math.sin(phase) * Math.exp(-t * 24) * 0.48;

    // Multi-tap stereo clap transient
    let clapEnv = Math.exp(-t * 18) * 0.42;
    for (const h of microHits) {
      if (t >= h) {
        clapEnv += Math.exp(-(t - h) * 115) * 0.42;
      }
    }
    const nL = svfL.bp((rng() * 2 - 1) * clapEnv, 1950, 1.1);
    const nR = svfR.bp((rng() * 2 - 1) * clapEnv, 2150, 1.1);
    const idx = startIdx + i;
    if (idx < L.length) {
      L[idx] += (body + nL * 0.85) * amp;
      R[idx] += (body + nR * 0.85) * amp;
    }
  }
}

// 3. Soft Shuffled Hi-Hat / Crisp Shaker
function renderHiHat(L, R, startIdx, amp = 0.14, open = false, pan = 0.12, rng) {
  const dur = open ? 0.16 : 0.042;
  const len = Math.floor(SR * dur);
  const svf = createSVF();
  const decay = open ? 18 : 68;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.exp(-t * decay) * Math.min(1, t / 0.002);
    // Metallic 6-partial shimmer + filtered air
    const metal =
      (Math.sin(2 * Math.PI * 3140 * t) +
        Math.sin(2 * Math.PI * 4680 * t) +
        Math.sin(2 * Math.PI * 6230 * t)) *
      0.16;
    const air = svf.bp(rng() * 2 - 1, 7800, 1.4);
    addPanSample(L, R, startIdx + i, (air * 0.8 + metal * 0.35) * env * amp, pan);
  }
}

// 4. Warm Resonant Moog-Style Sub + Saw Synth Bass
function renderBassNote(L, R, startIdx, durSec, midi, amp = 0.42) {
  const len = Math.floor(SR * (durSec + 0.08));
  const freq = midiToHz(midi);
  const dt = freq / SR;
  const svf = createSVF();
  let phase = 0;
  let subPhase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.008);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 28) : 1;
    const env = atk * rel * (0.62 + 0.38 * Math.exp(-t * 6.5));
    const cutoff = 230 + 1350 * Math.exp(-t * 14);
    phase = (phase + dt) % 1;
    subPhase = (subPhase + dt * 0.5) % 1;
    const saw = 2 * phase - 1 - polyBlep(phase, dt);
    const filtered = svf.lp(saw, cutoff, 0.32);
    const sub = Math.sin(2 * Math.PI * subPhase) * 0.52;
    const sample = Math.tanh((filtered * 0.72 + sub) * 1.25) * env * amp;
    addPanSample(L, R, startIdx + i, sample, 0);
  }
}

// 5. Lush Detuned Juno-106 Stereo Chorus Pad
function renderPadChord(L, R, startIdx, durSec, midis, amp = 0.14, bright = 1.0) {
  const releaseSec = 0.45;
  const len = Math.floor(SR * (durSec + releaseSec));
  const detunes = [-0.0045, 0, 0.0048];
  const pans = [-0.55, 0, 0.55];
  const svfL = createSVF();
  const svfR = createSVF();

  // Pre-track oscillator phases per note & detune voice
  const voices = [];
  for (const m of midis) {
    const baseHz = midiToHz(m);
    for (let v = 0; v < detunes.length; v++) {
      voices.push({
        dt: (baseHz * (1 + detunes[v])) / SR,
        phase: (m * 0.17 + v * 0.31) % 1,
        pan: pans[v],
      });
    }
  }

  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.28);
    const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / releaseSec) : 1;
    const env = atk * rel * rel;
    const cutoff = (620 + 440 * Math.sin(t * 1.1) + 420 * bright) * (0.55 + 0.45 * atk);
    let sL = 0;
    let sR = 0;
    for (const v of voices) {
      v.phase = (v.phase + v.dt) % 1;
      const saw = 2 * v.phase - 1 - polyBlep(v.phase, v.dt);
      const tri = 1 - 4 * Math.abs(v.phase - 0.5);
      const w = saw * 0.55 + tri * 0.45;
      const angle = (v.pan + 1) * 0.25 * Math.PI;
      sL += w * Math.cos(angle);
      sR += w * Math.sin(angle);
    }
    const norm = 1 / Math.sqrt(voices.length);
    const idx = startIdx + i;
    if (idx < L.length) {
      L[idx] += svfL.lp(sL * norm, cutoff, 0.18) * env * amp;
      R[idx] += svfR.lp(sR * norm, cutoff, 0.18) * env * amp;
    }
  }
}

// 6. Sparkling DX7-Style FM Electric Piano / Rhodes Chord
function renderFmRhodes(L, R, startIdx, durSec, midis, amp = 0.22, panBias = 0) {
  const len = Math.floor(SR * (durSec + 0.35));
  for (let nIdx = 0; nIdx < midis.length; nIdx++) {
    const freq = midiToHz(midis[nIdx]);
    const pan = Math.max(-0.6, Math.min(0.6, panBias + (nIdx - (midis.length - 1) / 2) * 0.16));
    const norm = amp / Math.sqrt(midis.length);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const atk = Math.min(1, t / 0.006);
      const decay = Math.exp(-t * 3.1) * (t > durSec ? Math.exp(-(t - durSec) * 14) : 1);
      const tineEnv = Math.exp(-t * 16) * 1.45;
      const mod =
        Math.sin(2 * Math.PI * freq * 2.0 * t) * tineEnv +
        Math.sin(2 * Math.PI * freq * 3.0 * t) * tineEnv * 0.25;
      const trem = 0.9 + 0.1 * Math.sin(2 * Math.PI * 4.2 * t + nIdx);
      const sample = Math.sin(2 * Math.PI * freq * t + mod) * atk * decay * trem * norm;
      addPanSample(L, R, startIdx + i, sample, pan);
    }
  }
}

// 7. Plucky Retro-Modern Synthwave Arpeggio Note
function renderPluckArp(L, R, startIdx, durSec, midi, amp = 0.2, pan = 0) {
  const len = Math.floor(SR * (durSec + 0.14));
  const freq = midiToHz(midi);
  const dt = freq / SR;
  const svf = createSVF();
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const atk = Math.min(1, t / 0.004);
    const env = atk * Math.exp(-t * 9.5);
    const cutoff = 420 + 2600 * Math.exp(-t * 18);
    phase = (phase + dt) % 1;
    const saw = 2 * phase - 1 - polyBlep(phase, dt);
    const tri = 1 - 4 * Math.abs(phase - 0.5);
    const out = svf.lp(saw * 0.6 + tri * 0.4, cutoff, 0.28) * env * amp;
    addPanSample(L, R, startIdx + i, out, pan);
  }
}

// 8. Expressive Warm Arcade Synth Lead (smooth glide + delayed vibrato)
function renderLeadNote(L, R, startIdx, durSec, midi, prevMidi, amp = 0.24, pan = 0) {
  const len = Math.floor(SR * (durSec + 0.22));
  const targetHz = midiToHz(midi);
  const startHz = prevMidi ? midiToHz(prevMidi) : targetHz;
  const svf = createSVF();
  let phase1 = 0;
  let phase2 = 0.25;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const glide = Math.min(1, t / 0.032);
    const baseHz = startHz + (targetHz - startHz) * glide;
    const vibDepth = Math.min(1, Math.max(0, (t - 0.08) / 0.2)) * 0.0055;
    const freq = baseHz * (1 + Math.sin(2 * Math.PI * 5.4 * t) * vibDepth);
    const dt1 = freq / SR;
    const dt2 = (freq * 1.0035) / SR;
    phase1 = (phase1 + dt1) % 1;
    phase2 = (phase2 + dt2) % 1;

    const atk = Math.min(1, t / 0.014);
    const rel = t > durSec ? Math.exp(-(t - durSec) * 16) : 1;
    const env = atk * rel * (0.76 + 0.24 * Math.exp(-t * 5));

    // Warm blend: FM glassy core + soft detuned PolyBLEP pulse/triangle
    const saw = 2 * phase1 - 1 - polyBlep(phase1, dt1);
    const tri = 1 - 4 * Math.abs(phase2 - 0.5);
    const bell = Math.sin(
      2 * Math.PI * phase1 + 0.55 * Math.exp(-t * 14) * Math.sin(4 * Math.PI * phase1),
    );
    const cutoff = 1250 + 1700 * Math.exp(-t * 8);
    const raw = svf.lp(saw * 0.35 + tri * 0.35 + bell * 0.55, cutoff, 0.22);
    addPanSample(L, R, startIdx + i, raw * env * amp, pan);
  }
}

// ---------- 1. COMPOSE "LAGUNA SYNTH" SOUNDTRACK (32 BARS @ 114 BPM = 67.37s) ----------

function generateSoundtrack() {
  const bpm = 114;
  const beatSec = 60 / bpm;
  const stepSec = beatSec / 4; // 16th-note step
  const bars = 32;
  const stepsPerBar = 16;
  const loopSamples = Math.round(bars * 4 * beatSec * SR);
  const tailSamples = Math.round(2 * 4 * beatSec * SR); // 2 extra bars for seamless circular wrap
  const totalSamples = loopSamples + tailSamples;

  const drumsL = new Float32Array(totalSamples);
  const drumsR = new Float32Array(totalSamples);
  const musicL = new Float32Array(totalSamples);
  const musicR = new Float32Array(totalSamples);
  const fxBusL = new Float32Array(totalSamples);
  const fxBusR = new Float32Array(totalSamples);
  const sidechain = new Float32Array(totalSamples).fill(1);

  const rng = mulberry32(20261222);

  // Rich D-Major / B-Minor 9th voicings (MIDI notes)
  const CHORDS = {
    Dmaj9: { bass: 38, pad: [57, 61, 64, 66], arp: [62, 66, 69, 73, 76, 73, 69, 66] },
    Aadd9: { bass: 45, pad: [57, 59, 61, 64], arp: [57, 61, 64, 69, 71, 69, 64, 61] },
    Bm9: { bass: 47, pad: [57, 59, 61, 66], arp: [59, 62, 66, 69, 73, 69, 66, 62] },
    Gmaj9: { bass: 43, pad: [55, 59, 62, 66], arp: [55, 59, 62, 66, 69, 66, 62, 59] },
    Em9: { bass: 40, pad: [55, 59, 62, 66], arp: [64, 67, 71, 74, 78, 74, 71, 67] },
    Fsm7: { bass: 42, pad: [54, 57, 61, 64], arp: [54, 57, 61, 64, 69, 64, 61, 57] },
    A13sus: { bass: 45, pad: [55, 57, 62, 66], arp: [57, 62, 64, 66, 69, 66, 64, 62] },
  };

  const PROGRESSION = [
    // Section A (0..7): Sunlit Arcade Groove
    'Dmaj9',
    'Aadd9',
    'Bm9',
    'Gmaj9',
    'Dmaj9',
    'Aadd9',
    'Em9',
    'A13sus',
    // Section B (8..15): Neon Lift
    'Dmaj9',
    'Aadd9',
    'Bm9',
    'Gmaj9',
    'Em9',
    'Fsm7',
    'Gmaj9',
    'A13sus',
    // Section C (16..23): Lush Synthwave Chorus
    'Gmaj9',
    'Aadd9',
    'Fsm7',
    'Bm9',
    'Em9',
    'A13sus',
    'Dmaj9',
    'A13sus',
    // Section D (24..31): Chill Starlight Breakdown & Turnaround
    'Bm9',
    'Fsm7',
    'Gmaj9',
    'Dmaj9',
    'Em9',
    'Fsm7',
    'Gmaj9',
    'A13sus',
  ];

  // Memorable, playful 16th-note melody phrases per bar (step -> [midi, lenSteps])
  const MELODY_BY_BAR = {
    // Sec A: light playful hooks
    0: [
      [0, 74, 2],
      [4, 78, 2],
      [6, 81, 3],
      [10, 78, 2],
      [12, 76, 3],
    ],
    1: [
      [0, 73, 3],
      [6, 74, 2],
      [8, 76, 4],
      [14, 73, 2],
    ],
    2: [
      [0, 74, 2],
      [4, 78, 2],
      [6, 83, 3],
      [10, 81, 2],
      [12, 78, 3],
    ],
    3: [
      [0, 76, 3],
      [4, 74, 2],
      [8, 71, 5],
    ],
    4: [
      [0, 74, 2],
      [3, 76, 2],
      [6, 78, 2],
      [8, 81, 3],
      [12, 83, 3],
    ],
    5: [
      [0, 81, 3],
      [4, 78, 2],
      [8, 76, 4],
      [14, 74, 2],
    ],
    6: [
      [0, 76, 2],
      [4, 78, 2],
      [6, 81, 3],
      [10, 78, 2],
      [12, 76, 3],
    ],
    7: [
      [0, 74, 3],
      [6, 76, 3],
      [10, 73, 4],
    ],

    // Sec B: lifted arcade energy
    8: [
      [0, 81, 2],
      [3, 78, 2],
      [6, 81, 2],
      [8, 86, 3],
      [12, 85, 3],
    ],
    9: [
      [0, 81, 3],
      [6, 78, 2],
      [8, 76, 3],
      [12, 78, 3],
    ],
    10: [
      [0, 83, 2],
      [4, 81, 2],
      [6, 78, 2],
      [8, 81, 3],
      [12, 78, 3],
    ],
    11: [
      [0, 74, 2],
      [4, 76, 2],
      [6, 78, 3],
      [10, 81, 4],
    ],
    12: [
      [0, 83, 2],
      [3, 81, 2],
      [6, 78, 2],
      [8, 76, 3],
      [12, 78, 3],
    ],
    13: [
      [0, 81, 3],
      [6, 78, 2],
      [8, 76, 4],
    ],
    14: [
      [0, 78, 2],
      [4, 81, 2],
      [6, 83, 3],
      [10, 81, 2],
      [12, 78, 3],
    ],
    15: [
      [0, 76, 2],
      [4, 78, 2],
      [8, 81, 3],
      [12, 76, 3],
    ],

    // Sec C: soaring synthwave chorus
    16: [
      [0, 86, 3],
      [4, 85, 2],
      [6, 81, 3],
      [10, 78, 2],
      [12, 81, 3],
    ],
    17: [
      [0, 83, 3],
      [4, 81, 2],
      [8, 76, 4],
      [14, 78, 2],
    ],
    18: [
      [0, 81, 2],
      [4, 83, 2],
      [6, 86, 3],
      [10, 85, 2],
      [12, 83, 3],
    ],
    19: [
      [0, 81, 3],
      [6, 78, 2],
      [8, 74, 5],
    ],
    20: [
      [0, 86, 2],
      [4, 88, 2],
      [6, 86, 2],
      [8, 85, 2],
      [10, 81, 2],
      [12, 78, 3],
    ],
    21: [
      [0, 81, 3],
      [4, 83, 2],
      [8, 81, 3],
      [12, 76, 3],
    ],
    22: [
      [0, 78, 2],
      [4, 81, 2],
      [6, 86, 3],
      [10, 81, 2],
      [12, 78, 3],
    ],
    23: [
      [0, 76, 3],
      [6, 78, 2],
      [10, 81, 4],
    ],

    // Sec D: chill starlight breakdown & build
    24: [
      [0, 78, 4],
      [6, 76, 3],
      [10, 74, 4],
    ],
    25: [
      [0, 73, 4],
      [8, 76, 4],
      [14, 74, 2],
    ],
    26: [
      [0, 71, 3],
      [4, 74, 3],
      [8, 78, 5],
    ],
    27: [
      [0, 76, 4],
      [8, 74, 5],
    ],
    28: [
      [0, 76, 2],
      [4, 78, 2],
      [8, 81, 4],
      [14, 78, 2],
    ],
    29: [
      [0, 81, 3],
      [6, 78, 3],
      [10, 76, 4],
    ],
    30: [
      [0, 78, 2],
      [4, 81, 2],
      [8, 83, 3],
      [12, 81, 3],
    ],
    31: [
      [0, 76, 2],
      [4, 78, 2],
      [8, 81, 3],
      [12, 76, 3],
    ],
  };

  let lastLeadMidi = 0;

  for (let bar = 0; bar < bars; bar++) {
    const section = Math.floor(bar / 8); // 0=A, 1=B, 2=C, 3=D
    const chord = CHORDS[PROGRESSION[bar]];
    const barStart = Math.round(bar * stepsPerBar * stepSec * SR);

    // 1. Lush Juno Chorus Pads (gentle in A/B, blooming in C/D)
    const padAmp = section === 2 ? 0.17 : section === 3 ? 0.14 : 0.085;
    const padBright = section === 2 ? 1.15 : section === 3 ? 0.85 : 0.65;
    renderPadChord(musicL, musicR, barStart, stepsPerBar * stepSec, chord.pad, padAmp, padBright);

    // 2. Syncopated Sparkling FM Rhodes Comping
    const rhodesHits = section === 3 ? [0, 8] : [0, 6, 10];
    for (const s of rhodesHits) {
      const idx = Math.round((bar * stepsPerBar + s) * stepSec * SR);
      renderFmRhodes(
        musicL,
        musicR,
        idx,
        stepSec * 4.5,
        chord.pad,
        section === 3 ? 0.2 : 0.17,
        s === 6 ? 0.15 : -0.15,
      );
    }

    // 3. Groove Drums & Sidechain Envelope
    for (let s = 0; s < stepsPerBar; s++) {
      const idx = Math.round((bar * stepsPerBar + s) * stepSec * SR);
      const isBreakdownSoft = section === 3 && bar < 28;

      // Kick on 4-on-the-floor or syncopated arcade groove
      const kickBeat = isBreakdownSoft
        ? s === 0 || s === 8
        : s === 0 || s === 4 || s === 8 || s === 12 || (section === 2 && bar % 2 === 1 && s === 14);
      if (kickBeat) {
        renderKick(drumsL, drumsR, idx, isBreakdownSoft ? 0.52 : 0.66);
        // Smooth sidechain ducking (~110 ms recovery)
        const duckLen = Math.floor(SR * 0.13);
        for (let k = 0; k < duckLen && idx + k < sidechain.length; k++) {
          const depth = isBreakdownSoft ? 0.16 : 0.28;
          const env = 1 - depth * Math.exp((-k / SR) * 26);
          sidechain[idx + k] = Math.min(sidechain[idx + k], env);
        }
      }

      // Snare/Clap backbeat in Sections B, C, and build bars 28..31
      if (
        (section === 1 || section === 2 || (section === 3 && bar >= 28)) &&
        (s === 4 || s === 12)
      ) {
        renderSnareClap(drumsL, drumsR, idx, section === 2 ? 0.42 : 0.34, rng);
      }

      // Shuffled soft hi-hats
      if (s % 2 === 0 || (section >= 1 && s % 4 === 3)) {
        const isOpen = (section === 1 || section === 2) && s === 14;
        const vel = isOpen ? 0.16 : s % 4 === 2 ? 0.13 : 0.075;
        renderHiHat(drumsL, drumsR, idx, vel, isOpen, s % 4 === 2 ? 0.18 : -0.14, rng);
      }
    }

    // 4. Bouncy Moog Synthwave Bassline
    const bassPattern =
      section === 3 && bar < 28
        ? [
            [0, 0, 6],
            [8, 0, 6],
          ]
        : section === 2
          ? [
              [0, 0, 2],
              [2, 12, 2],
              [4, 0, 2],
              [6, 12, 2],
              [8, 0, 2],
              [10, 12, 2],
              [12, 0, 2],
              [14, 7, 2],
            ]
          : [
              [0, 0, 3],
              [3, 12, 2],
              [6, 0, 2],
              [8, 0, 3],
              [11, 12, 2],
              [14, 7, 2],
            ];
    for (const [s, offsetSemi, durSteps] of bassPattern) {
      const idx = Math.round((bar * stepsPerBar + s) * stepSec * SR);
      renderBassNote(
        musicL,
        musicR,
        idx,
        durSteps * stepSec * 0.9,
        chord.bass + offsetSemi,
        section === 2 ? 0.4 : 0.36,
      );
    }

    // 5. Sparkling Pluck Arpeggio (routed to Ping-Pong Delay bus!)
    for (let a = 0; a < 8; a++) {
      const s = a * 2;
      if (section === 3 && bar < 28 && a % 2 === 1) continue;
      const idx = Math.round((bar * stepsPerBar + s) * stepSec * SR);
      const note = chord.arp[a % chord.arp.length] + (section === 2 && a >= 4 ? 12 : 0);
      const pan = a % 2 === 0 ? -0.35 : 0.35;
      renderPluckArp(fxBusL, fxBusR, idx, stepSec * 1.6, note, section === 2 ? 0.16 : 0.13, pan);
    }

    // 6. Expressive Arcade Synth Lead (routed to Ping-Pong Delay bus!)
    const phrase = MELODY_BY_BAR[bar] || [];
    for (const [s, midi, lenSteps] of phrase) {
      const idx = Math.round((bar * stepsPerBar + s) * stepSec * SR);
      const pan = Math.sin((bar * 16 + s) * 0.12) * 0.18;
      renderLeadNote(
        fxBusL,
        fxBusR,
        idx,
        lenSteps * stepSec * 0.92,
        midi,
        lastLeadMidi,
        section === 2 ? 0.25 : 0.21,
        pan,
      );
      lastLeadMidi = midi;
    }
  }

  // Apply tempo-synced dotted-8th stereo ping-pong delay to Arp + Lead bus
  const dottedEighthSamples = Math.round(stepSec * 3 * SR);
  applyPingPongDelay(fxBusL, fxBusR, dottedEighthSamples, 0.34, 0.32);

  // Combine buses with sidechain ducking on melodic/pad bus, then apply lush stereo glue reverb
  const mixL = new Float32Array(totalSamples);
  const mixR = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    const sc = sidechain[i];
    mixL[i] = drumsL[i] + (musicL[i] + fxBusL[i]) * sc;
    mixR[i] = drumsR[i] + (musicR[i] + fxBusR[i]) * sc;
  }
  applyStereoReverb(mixL, mixR, 0.2, 0.76, 0.38);

  // Circular tail wrap-around: fold extra 2 bars of reverb/delay tail onto start for 100% seamless loop!
  const finalL = new Float32Array(loopSamples);
  const finalR = new Float32Array(loopSamples);
  for (let i = 0; i < loopSamples; i++) {
    finalL[i] = mixL[i];
    finalR[i] = mixR[i];
  }
  for (let i = 0; i < tailSamples; i++) {
    finalL[i] += mixL[loopSamples + i];
    finalR[i] += mixR[loopSamples + i];
  }

  masterStereo(finalL, finalR, 0.84, 1.15);
  writeAssetPair('background-arcade', finalL, finalR, true);
}

// ---------- 2. COHESIVE MODERN ARCADE SFX PALETTE (KEY OF D MAJOR) ----------

function makeSfxBuffer(durSec) {
  const n = Math.round(durSec * SR);
  return { L: new Float32Array(n), R: new Float32Array(n) };
}

function finalizeSfx(name, buf, wetReverb = 0.14, targetPeak = 0.85) {
  if (wetReverb > 0) {
    applyStereoReverb(buf.L, buf.R, wetReverb, 0.62, 0.42);
  }
  // Tiny fade-out over last 12ms to guarantee zero click
  const fadeN = Math.min(Math.floor(SR * 0.012), buf.L.length);
  for (let i = 0; i < fadeN; i++) {
    const g = (fadeN - 1 - i) / fadeN;
    buf.L[buf.L.length - 1 - i] *= 1 - g;
    buf.R[buf.R.length - 1 - i] *= 1 - g;
  }
  masterStereo(buf.L, buf.R, targetPeak, 1.1);
  writeAssetPair(name, buf.L, buf.R, false);
}

function generateSfxSuite() {
  const rng = mulberry32(991177);

  // 1. game-start: Short, pleasant modern arcade Dmaj9 bell activation
  {
    const buf = makeSfxBuffer(0.5);
    const notes = [
      [0.0, 74, 0.18, -0.2],
      [0.065, 78, 0.2, 0.0],
      [0.13, 81, 0.24, 0.2],
      [0.195, 86, 0.3, 0.0],
    ];
    for (const [t0, m, d, p] of notes) {
      renderFmRhodes(buf.L, buf.R, Math.round(t0 * SR), d, [m], 0.48, p);
    }
    finalizeSfx('game-start', buf, 0.18, 0.82);
  }

  // 2. food-collect: Crisp, juicy modern digital bubble-pop + harmonic sparkle
  {
    const buf = makeSfxBuffer(0.24);
    const n = buf.L.length;
    let ph1 = 0;
    let ph2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      // Resonant upward liquid pop (D5 -> A5)
      const f1 = 587.33 + 390 * (1 - Math.exp(-t * 38));
      ph1 += (2 * Math.PI * f1) / SR;
      const env1 = Math.min(1, t / 0.003) * Math.exp(-t * 21);
      const pop = Math.sin(ph1) * env1 * 0.72;

      // Sparkling FM harmonic overtone delayed by 16ms
      let sparkle = 0;
      if (t > 0.014) {
        const ts = t - 0.014;
        const f2 = 1174.66;
        ph2 += (2 * Math.PI * f2) / SR;
        const env2 = Math.min(1, ts / 0.003) * Math.exp(-ts * 19);
        sparkle = Math.sin(ph2 + 0.65 * Math.exp(-ts * 32) * Math.sin(2 * ph2)) * env2 * 0.42;
      }
      addPanSample(buf.L, buf.R, i, pop + sparkle, 0);
    }
    finalizeSfx('food-collect', buf, 0.12, 0.85);
  }

  // 3. bonus-collect: Shimmering crystalline 5-note golden sparkle arpeggio
  {
    const buf = makeSfxBuffer(0.62);
    const notes = [74, 78, 81, 85, 88, 93];
    notes.forEach((m, idx) => {
      const t0 = idx * 0.048;
      renderFmRhodes(buf.L, buf.R, Math.round(t0 * SR), 0.28, [m], 0.42, (idx - 2.5) * 0.16);
    });
    finalizeSfx('bonus-collect', buf, 0.24, 0.84);
  }

  // 4. score-milestone: Subtle positive warm harmonic feedback chime
  {
    const buf = makeSfxBuffer(0.44);
    renderFmRhodes(buf.L, buf.R, 0, 0.22, [81], 0.45, -0.15);
    renderFmRhodes(buf.L, buf.R, Math.round(0.085 * SR), 0.3, [86, 90], 0.5, 0.15);
    finalizeSfx('score-milestone', buf, 0.2, 0.8);
  }

  // 5. collision-soft: Cushioned, velvety sub-thud + damped wooden knock (zero harsh screech)
  {
    const buf = makeSfxBuffer(0.32);
    const svf = createSVF();
    let ph1 = 0;
    let ph2 = 0;
    for (let i = 0; i < buf.L.length; i++) {
      const t = i / SR;
      const fSub = 48 + 115 * Math.exp(-t * 28);
      ph1 += (2 * Math.PI * fSub) / SR;
      const sub = Math.sin(ph1) * Math.min(1, t / 0.004) * Math.exp(-t * 14) * 0.78;

      const fKnock = 135 + 170 * Math.exp(-t * 45);
      ph2 += (2 * Math.PI * fKnock) / SR;
      const knock = Math.sin(ph2) * Math.exp(-t * 26) * 0.45;

      const puff = svf.lp((rng() * 2 - 1) * Math.exp(-t * 40), 520, 0.15) * 0.28;
      addPanSample(buf.L, buf.R, i, sub + knock + puff, 0);
    }
    finalizeSfx('collision-soft', buf, 0.1, 0.84);
  }

  // 6. game-over: Smooth, nostalgic descending 4-note electronic cadence
  {
    const buf = makeSfxBuffer(1.1);
    const notes = [
      [0.0, [66, 74], 0.24, -0.15],
      [0.18, [64, 73], 0.24, 0.1],
      [0.36, [62, 71], 0.26, -0.1],
      [0.54, [57, 62, 66], 0.48, 0.0],
    ];
    for (const [t0, chord, d, p] of notes) {
      renderFmRhodes(buf.L, buf.R, Math.round(t0 * SR), d, chord, 0.46, p);
    }
    renderBassNote(buf.L, buf.R, Math.round(0.54 * SR), 0.42, 45, 0.3);
    finalizeSfx('game-over', buf, 0.24, 0.82);
  }

  // 7. game-restart: Brief positive 2-note activation pulse
  {
    const buf = makeSfxBuffer(0.3);
    renderFmRhodes(buf.L, buf.R, 0, 0.14, [69], 0.45, -0.15);
    renderFmRhodes(buf.L, buf.R, Math.round(0.065 * SR), 0.2, [74, 81], 0.5, 0.15);
    finalizeSfx('game-restart', buf, 0.16, 0.82);
  }

  // 8. high-score: Distinctive celebratory digital chime fanfare
  {
    const buf = makeSfxBuffer(1.35);
    const run = [
      [0.0, [74], 0.18, -0.3],
      [0.075, [78], 0.18, -0.15],
      [0.15, [81], 0.2, 0.0],
      [0.225, [86], 0.24, 0.15],
      [0.31, [88], 0.24, 0.25],
      [0.4, [74, 78, 81, 86, 90], 0.72, 0.0],
    ];
    for (const [t0, chord, d, p] of run) {
      renderFmRhodes(buf.L, buf.R, Math.round(t0 * SR), d, chord, 0.5, p);
    }
    renderPadChord(buf.L, buf.R, Math.round(0.38 * SR), 0.65, [62, 66, 69, 74], 0.22, 1.1);
    finalizeSfx('high-score', buf, 0.28, 0.85);
  }

  // 9. ui-click: Subtle velvety tactile UI tick
  {
    const buf = makeSfxBuffer(0.068);
    let ph = 0;
    for (let i = 0; i < buf.L.length; i++) {
      const t = i / SR;
      const f = 580 + 420 * Math.exp(-t * 140);
      ph += (2 * Math.PI * f) / SR;
      const env = Math.min(1, t / 0.0018) * Math.exp(-t * 82);
      addPanSample(buf.L, buf.R, i, Math.sin(ph) * env * 0.72, 0);
    }
    finalizeSfx('ui-click', buf, 0.05, 0.76);
  }

  // 10. mode-fx: Ethereal modern arcade shimmer for portals / spells / magnets / pickups
  {
    const buf = makeSfxBuffer(0.36);
    renderPluckArp(buf.L, buf.R, 0, 0.16, 81, 0.44, -0.25);
    renderPluckArp(buf.L, buf.R, Math.round(0.065 * SR), 0.2, 88, 0.44, 0.25);
    finalizeSfx('mode-fx', buf, 0.22, 0.8);
  }
}

console.log('Generating studio audio assets ("Laguna Synth" — 44.1 kHz Stereo -> OGG + MP3)...');
generateSoundtrack();
generateSfxSuite();
console.log(
  'Done! All audio assets written to apps/site/public/audio/ and packages/game/public/audio/.',
);
