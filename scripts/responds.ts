// Which options audibly change a sound, measured: each option is set to two far-apart values and the two renders are
// compared by `distance` (spectrum.ts; level is factored out, so this is about character, not loudness). An option
// "responds" when the change is at least RESPONDS, a third of the distance between the closest two different core
// sounds. intensity is how hard: for some sounds that is only louder, so for it a change of 3 dB in peak also
// counts (as RESPONDS). level and off apply to every sound by construction (they scale the whole render) and are not probed;
// wet is applied by the engine at play time, so it is the same for every sound and cannot be measured offline.
// Used by scripts/catalogue-check.ts, scripts/options-table.ts and test/options.test.ts.
import { renderSound, type PlayOptions } from '../src/index';
import { distance, profile } from './spectrum';

export const RESPONDS = 2.5;
const peak = (s: Float32Array) => s.reduce((a, x) => Math.max(a, Math.abs(x)), 0);

type Probe = { a: PlayOptions; b: PlayOptions; context?: [object, object] };
export const PROBES = {
  pitch: { a: { pitch: 0.7 }, b: { pitch: 1.5 } },
  note: { a: { note: 1 }, b: { note: 5 } },
  key: { a: {}, b: {}, context: [{ key: 'C major' }, { key: 'F# minor' }] },
  intensity: { a: { intensity: 0.15 }, b: { intensity: 1 } },
  ring: { a: { ring: 0.5 }, b: { ring: 2 } },
  tone: { a: { tone: 0.5 }, b: { tone: 2 } },
  seconds: { a: { seconds: 0.2 }, b: { seconds: 1.2 } },
  chord: { a: {}, b: { chord: ['A3', 'E4', 'G4', 'C5'] } },
  material: { a: {}, b: {}, context: [{ material: 'wood' }, { material: 'metal' }] },
} satisfies Record<string, Probe>;
export type Probed = keyof typeof PROBES;

/** For each probed option, how far apart its two settings sound (0 = identical). */
export function responses(name: string): Record<Probed, number> {
  const out = {} as Record<Probed, number>;
  for (const [option, probe] of Object.entries(PROBES) as [Probed, Probe][]) {
    const [ca, cb] = probe.context ?? [{}, {}];
    const a = renderSound(name, probe.a, { seed: 1, ...ca });
    const b = renderSound(name, probe.b, { seed: 1, ...cb });
    const same = a.length === b.length && a.every((x, i) => x === b[i]);
    const louder = option === 'intensity' ? (Math.abs(20 * Math.log10((peak(b) || 1e-9) / (peak(a) || 1e-9))) / 3) * RESPONDS : 0;
    out[option] = same ? 0 : Math.max(distance(profile(a), profile(b)), louder);
  }
  return out;
}

/** The options a sound responds to (see RESPONDS). */
export function respondsTo(name: string): Probed[] {
  return (Object.entries(responses(name)) as [Probed, number][]).filter(([, d]) => d >= RESPONDS).map(([o]) => o);
}

/** The rule every sound meets: a size control (pitch, or note for a tuned sound) and a character control. */
export const SIZE: Probed[] = ['pitch', 'note'];
export const CHARACTER: Probed[] = ['ring', 'tone', 'seconds', 'intensity', 'material'];
