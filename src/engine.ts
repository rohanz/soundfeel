// Web Audio playback for one AudioContext: a master level, a limiter, a shared
// generated reverb, one-shot sounds from rendered samples, and pads made of
// live oscillators. page.ts owns when this exists; nothing here touches the
// page or runs at import.
import { playableChord } from './music';
import { reverbTail } from './tones';

export type PadVoice = { setLevel(level: number): void; stop(): void };

export type Engine = {
  /** Plays rendered samples once. `wet` (0 to 1) is how much also goes to the reverb. */
  play(samples: Float32Array, wet: number): void;
  setLevel(level: number): void;
  /** Fades everything in or out (see the comment inside). */
  setAudible(audible: boolean): void;
  startPad(notes: number[], level: number): PadVoice;
  close(): void;
};

/** A pad can never be set louder than this, whatever it is asked for: it sits under everything else. */
export const PAD_MAX_LEVEL = 0.12;

export function createEngine(ctx: AudioContext, level: number): Engine {
  // sources -> fade (on/off, away) -> master (the caller's level) -> limiter -> speakers
  const fade = ctx.createGain();
  const master = ctx.createGain();
  master.gain.value = level;
  // A limiter, as a safety net for many sounds landing at once. Single sounds
  // stay under its threshold and pass through untouched.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -4;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.06;
  fade.connect(master).connect(limiter).connect(ctx.destination);

  let reverb: ConvolverNode | undefined;
  let room: AudioBuffer | undefined;
  // The reverb's "room": 2.4 seconds of generated tail, left and right from
  // different noise (that is what makes it wide). The one costly thing here, so
  // it is made once, in a quiet moment just after start, not mid-gesture.
  const makeRoom = () => {
    if (!room) {
      room = ctx.createBuffer(2, Math.round(2.4 * ctx.sampleRate), ctx.sampleRate);
      room.getChannelData(0).set(reverbTail(2.4, 11, ctx.sampleRate));
      room.getChannelData(1).set(reverbTail(2.4, 12, ctx.sampleRate));
    }
    return room;
  };
  const roomTimer = setTimeout(makeRoom, 0);
  const reverbInput = () => {
    if (!reverb) {
      reverb = ctx.createConvolver();
      reverb.buffer = makeRoom();
      reverb.connect(fade);
    }
    return reverb;
  };

  // Everything now sounding, as a way to cut each one dead when the page goes silent.
  const voices = new Set<() => void>();
  let audible = true;
  let silence: ReturnType<typeof setTimeout> | undefined;

  return {
    play(samples, wet) {
      const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
      buffer.getChannelData(0).set(samples);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(fade);
      let send: GainNode | undefined;
      if (wet > 0) {
        send = ctx.createGain();
        send.gain.value = wet;
        source.connect(send).connect(reverbInput());
      }
      const release = () => {
        voices.delete(cut);
        source.disconnect();
        send?.disconnect();
      };
      const cut = () => {
        source.onended = null;
        source.stop();
        release();
      };
      voices.add(cut);
      source.onended = release;
      source.start();
    },

    setLevel(value) {
      master.gain.setTargetAtTime(value, ctx.currentTime, 0.03);
    },

    // Fades everything in or out within a tenth of a second. Once a fade out is
    // over, whatever is still sounding is stopped for good and the context is
    // suspended, so a muted or background page does no audio work and lets the
    // device's audio output sleep. Stopping first matters: a suspended context
    // freezes its clock, and a pad or reverb tail left in it would carry on
    // from where it froze when sound came back.
    //
    // While audible, the context is left running between sounds on purpose:
    // resuming takes a moment, and a hover click that waits for it is late.
    setAudible(now) {
      if (now === audible) return;
      audible = now;
      clearTimeout(silence); // only the latest change may suspend, and only after its own whole fade
      fade.gain.setTargetAtTime(now ? 1 : 0, ctx.currentTime, 0.03);
      if (now) void ctx.resume().catch(() => {});
      else {
        silence = setTimeout(() => {
          voices.forEach((cut) => cut());
          voices.clear();
          reverb?.disconnect(); // and its tail with it: the next reverberant sound makes a fresh one
          reverb = undefined;
          // A moment more before sleeping, so the audio thread carries the stops out: asked for and then
          // frozen at once, they would only happen when sound came back.
          silence = setTimeout(() => void ctx.suspend().catch(() => {}), 100);
        }, 200);
      }
    },

    // A pad: a held chord of soft sine tones. Each note has a twin a fraction
    // of a hertz away, so the pair slowly beats, and each swells and sinks at
    // its own slow rate while the brightness breathes: no two rates match, so
    // it never audibly repeats. It fades in within about a third of a second.
    startPad(chord, padLevel) {
      const notes = playableChord(chord, ctx.sampleRate); // a chord the device's rate cannot play, moved by octaves
      const sources: OscillatorNode[] = [];
      const nodes: AudioNode[] = [];
      const osc = (f: number) => {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        o.start();
        sources.push(o);
        return o;
      };
      const gainNode = (value: number) => {
        const g = ctx.createGain();
        g.gain.value = value;
        nodes.push(g);
        return g;
      };
      const CUTOFF = 1400; // the low-pass the chord's brightness breathes around, in Hz

      const out = gainNode(0);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = CUTOFF;
      nodes.push(filter);
      filter.connect(out).connect(fade);
      osc(0.05).connect(gainNode(CUTOFF * 0.35)).connect(filter.frequency); // one breath every twenty seconds

      const share = 1 / notes.length;
      notes.forEach((f, i) => {
        const note = gainNode(share);
        note.connect(filter);
        osc(f).connect(note);
        osc(f * 1.003).connect(note); // the near-twin that makes the slow drift
        osc(0.05 + 0.019 * (i + 1)).connect(gainNode(share * 0.35)).connect(note.gain); // 8 to 20 seconds a cycle
      });

      const capped = (l: number) => Math.min(PAD_MAX_LEVEL, Math.max(0, l));
      out.gain.setTargetAtTime(capped(padLevel), ctx.currentTime, 0.1);

      let done = false;
      const release = () => {
        voices.delete(cut);
        sources.forEach((s) => s.disconnect());
        nodes.forEach((n) => n.disconnect());
      };
      const cut = () => {
        done = true;
        sources.forEach((s) => {
          s.onended = null;
          s.stop();
        });
        release();
      };
      voices.add(cut);

      return {
        setLevel(l) {
          if (!done) out.gain.setTargetAtTime(capped(l), ctx.currentTime, 0.06);
        },
        stop() {
          if (done) return;
          done = true;
          const t = ctx.currentTime;
          // A short release: a three second one was far too long.
          out.gain.setTargetAtTime(0, t, 0.12);
          sources.forEach((s) => s.stop(t + 0.9));
          sources[0].onended = release;
        },
      };
    },

    close() {
      clearTimeout(roomTimer);
      clearTimeout(silence);
      voices.forEach((cut) => cut());
      voices.clear();
      // WebKit can carry out a resume() asked for before this close() after it, reopening the context ("closed",
      // then "running" again), which leaves audio hardware held after destroy(). Closed means closed: close again.
      const shut = () => void ctx.close().catch(() => {});
      ctx.addEventListener('statechange', () => ctx.state === 'running' && shut());
      shut();
    },
  };
}
