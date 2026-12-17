// Spectra for the pitch and aliasing tests (test/pitch.test.ts): a plain FFT, band energies comparable across sample
// rates, and the comparison that finds a component a render has and its reference does not.

// ---- Aliasing: band energies, comparable across sample rates. ----
function fft(re: Float64Array, im: Float64Array) {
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
        const [c, s] = [Math.cos(a * k), Math.sin(a * k)];
        const [xr, xi] = [re[i + k + len / 2] * c - im[i + k + len / 2] * s, re[i + k + len / 2] * s + im[i + k + len / 2] * c];
        re[i + k + len / 2] = re[i + k] - xr;
        im[i + k + len / 2] = im[i + k] - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
    }
  }
}
// Energy per band (1/24 octave, at least 10 Hz wide) from 40 Hz up, over the first second, Hann-windowed and padded
// to at least a quarter second (so every band holds FFT bins); scaled by the rate, so the same sound has the same
// band energies whatever rate it is rendered at.
const EDGES = [40];
while (EDGES.at(-1)! < 24000) EDGES.push(Math.max(EDGES.at(-1)! * 2 ** (1 / 24), EDGES.at(-1)! + 10));
export function bands(s: Float32Array, sr: number): number[] {
  const len = Math.min(s.length, sr);
  let n = 1;
  while (n < Math.max(len, sr / 4)) n <<= 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < len; i++) re[i] = s[i] * Math.sin((Math.PI * i) / len) ** 2;
  fft(re, im);
  const out = new Array(EDGES.length - 1).fill(0);
  for (let k = 1; k < n / 2; k++) {
    const f = (k * sr) / n;
    if (f < 40 || f >= EDGES.at(-1)!) continue;
    let [lo, hi] = [0, EDGES.length - 1]; // the band holding f: binary search over the edges
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (EDGES[mid] <= f) lo = mid;
      else hi = mid;
    }
    out[lo] += (re[k] ** 2 + im[k] ** 2) / (n * sr);
  }
  return out;
}
// The bands of `s` (at `sr`) that hold a component the reference does not: described, empty when there is none.
// The two spectra are lined up at the render's loudest band (a sound scaled to its peak is louder or quieter overall
// at another rate, as it keeps more or fewer partials; it is the shape that must match). A band is reported when it
// is within 40 dB of that loudest band, over 20 dB above anything the reference has within three bands (a short or
// narrow noise band varies by 15 dB from one render to another; a folded partial stands where the reference has
// nothing: the FM alias this was written for was 55 dB over it),
// and a line: 6 dB over the median of the eight bands around it (a broad rise is not folding). The top of the range,
// over 0.43 of the rate, is not checked: a struck sound's noise centred past it is held there, as in 0.1.0 (a click
// as bright as the rate allows), and only a component between 0.5 and 0.57 of the rate could fold back into it,
// which nothing in the library makes (every partial is left out from 0.45).
export function aliases(s: Float32Array, sr: number, ref: Float32Array, refRate: number): string[] {
  const [low, high] = [bands(s, sr), bands(ref, refRate)];
  const last = EDGES.findIndex((e) => e > Math.min(0.43 * sr, 20000)) - 1;
  const top = low.slice(0, last).reduce((m, x, i) => (x > low[m] ? i : m), 0);
  const near = (i: number) => Math.max(...high.slice(Math.max(0, i - 3), i + 4));
  if (near(top) < 1e-4 * Math.max(...high.slice(0, last))) return [`${EDGES[top].toFixed(0)} Hz: the loudest band, missing from the reference`];
  const [a, b] = [low[top], near(top)];
  const found: string[] = [];
  for (let i = 0; i < last; i++) {
    const x = low[i] / a;
    const y = near(i) / b;
    const around = [...low.slice(Math.max(0, i - 4), i), ...low.slice(i + 1, i + 5)].sort((p, q) => p - q);
    if (x > 1e-4 && x > 100 * y && low[i] > 4 * around[Math.floor(around.length / 2)])
      found.push(`${EDGES[i].toFixed(0)} Hz: ${(10 * Math.log10(x)).toFixed(1)} dB, ${(10 * Math.log10(x / y)).toFixed(1)} dB over the reference`);
  }
  return found;
}
