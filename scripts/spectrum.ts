// How the ear hears a sound, shared by `npm run measure` and the material tests.
const SR = 48000;

// IEC 61672 A-weighting as a gain: how loud the ear finds `f` Hz against 1 kHz.
function aWeight(f: number): number {
  const f2 = f * f;
  const ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  return ra * 1.2589; // +2 dB, so 1 kHz is 1
}

// Spectral centroid ("brightness") and A-weighted RMS ("loudness") over an
// 85 ms frame (4096 samples) from just before the peak, zero-padded, by a plain
// DFT. No window: many of these sounds peak in their first sample, and a taper
// would hide exactly that.
export function spectrum(s: Float32Array): { centroid: number; loudness: number } {
  const N = 4096;
  let at = 0;
  for (let i = 0; i < s.length; i++) if (Math.abs(s[i]) > Math.abs(s[at])) at = i;
  const frame = s.slice(Math.max(0, at - 512), Math.max(0, at - 512) + N);
  let num = 0;
  let den = 0;
  let energy = 0;
  for (let k = 1; k < N / 2; k++) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < frame.length; i++) {
      re += frame[i] * Math.cos((2 * Math.PI * k * i) / N);
      im -= frame[i] * Math.sin((2 * Math.PI * k * i) / N);
    }
    const mag = Math.hypot(re, im);
    num += mag * ((k * SR) / N);
    den += mag;
    energy += (mag * aWeight((k * SR) / N)) ** 2;
  }
  // Parseval: back to a time-domain RMS over the frame.
  return { centroid: den ? num / den : 0, loudness: Math.sqrt(2 * energy) / N };
}

// ---- Profiles and distance: whether two sounds are near-duplicates. Used by `npm run measure` and the tests. ----

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(a * k);
        const wi = Math.sin(a * k);
        const xr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi;
        const xi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}

const BANDS = 24; // log-spaced from 80 Hz to 16 kHz
const TIMES = [0.002, 0.005, 0.01, 0.02, 0.04, 0.08, 0.16, 0.32, 0.64, 1.28]; // envelope sampled on a log time axis
export type Profile = { shape: number[]; envelope: number[] };

/**
 * A sound's profile: its spectral shape (dB per log band, relative to its loudest band, floored at -40) and its
 * envelope (dB of short-time energy at log-spaced times after its peak, relative to the peak, floored at -60).
 * Short-time spectra over 1024-sample frames, hop 256, summed: the shape is the whole sound's colour.
 */
export function profile(s: Float32Array): Profile {
  const N = 1024;
  const band = new Float64Array(BANDS);
  const energy: number[] = [];
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => 80 * (16000 / 80) ** (i / BANDS));
  for (let start = 0; start < s.length; start += 256) {
    const re = new Float64Array(N);
    const im = new Float64Array(N);
    let e = 0;
    for (let i = 0; i < N && start + i < s.length; i++) {
      re[i] = s[start + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      e += s[start + i] ** 2;
    }
    energy.push(e);
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const f = (k * SR) / N;
      const b = edges.findIndex((edge, i) => f >= edge && f < edges[i + 1]);
      if (b >= 0) band[b] += re[k] ** 2 + im[k] ** 2;
    }
  }
  const top = Math.max(...band) || 1;
  const shape = [...band].map((x) => Math.max(-40, 10 * Math.log10(x / top || 1e-12)));
  const at = energy.indexOf(Math.max(...energy));
  const ePeak = energy[at] || 1;
  const envelope = TIMES.map((t) => {
    const i = at + Math.round((t * SR) / 256);
    return i < energy.length ? Math.max(-60, 10 * Math.log10(energy[i] / ePeak || 1e-12)) : -60;
  });
  return { shape, envelope };
}

/** How different two sounds are: RMS difference of spectral shape (dB) plus of envelope (dB, weighted half). */
export function distance(a: Profile, b: Profile): number {
  const rms = (x: number[], y: number[]) => Math.sqrt(x.reduce((acc, v, i) => acc + (v - y[i]) ** 2, 0) / x.length);
  return rms(a.shape, b.shape) + 0.5 * rms(a.envelope, b.envelope);
}
