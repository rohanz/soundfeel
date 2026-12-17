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
