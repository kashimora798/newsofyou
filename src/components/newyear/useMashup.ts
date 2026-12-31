import { useCallback, useEffect, useRef } from "react";

export type RoomId = "welcome" | "wall" | "cinema" | "polaroid" | "diary" | "wish";
export type TrackId = "alfaaz" | "mashup" | "tu_chahiye" | "jhumka" | "waada";

export interface LyricCue {
  at: number; // seconds inside the MP3 file
  line: string;
}

export interface TrackMeta {
  id: TrackId;
  title: string;
  subtitle: string;
  file: string;
  duration: number;
  cues: LyricCue[];
}

/**
 * Verified from the 3 uploaded MP3 files (48 kHz, exact lengths):
 *  - alfaaz.mp3  24.53s  ("Unki tareef mein kahein kya / Alfaaz hi nahi hain...")
 *  - mashup.mp3  16.70s  ("Tum mile, gul khile..." → 7.45s → "Rakhun chhupa ke main sach mein o Laila...")
 *  - jhumka.mp3  17.30s  ("Tenu lakhaan ton chhupa ke rakhaan... / Na paaveen kade dooriyan")
 */
export const TRACKS: Record<TrackId, TrackMeta> = {
  alfaaz: {
    id: "alfaaz",
    title: "Alfaaz",
    subtitle: "quiet awe",
    file: "/audio/newyear/alfaaz.mp3",
    duration: 24.53,
    cues: [
      { at: 0.0, line: "…" },
      { at: 2.5, line: "unki tareef mein kahein kya" },
      { at: 6.1, line: "alfaaz hi nahi hain" },
      { at: 9.4, line: "jo kuch mera hai, sab kuch unka hai" },
      { at: 14.4, line: "unse zyada kasam se" },
      { at: 17.6, line: "koi khaas hi nahi hai" },
      { at: 20.8, line: "khayal hai bada…" },
    ],
  },
  mashup: {
    id: "mashup",
    title: "Tum Mile × O Meri Laila",
    subtitle: "in full bloom",
    file: "/audio/newyear/mashup.mp3",
    duration: 16.7,
    cues: [
      { at: 0.0, line: "tum mile, gul khile…" },
      { at: 3.3, line: "gulzaar zindagi ye ho gayi" },
      { at: 7.45, line: "rakhun chhupa ke main sach mein, o Laila" },
      { at: 10.4, line: "maangu zamane se rab se, o Laila" },
      { at: 13.1, line: "kab se main tera hoon, sun meri Laila" },
    ],
  },
  jhumka: {
    id: "jhumka",
    title: "Tere Laiyan",
    subtitle: "always close",
    file: "/audio/newyear/jhumka.mp3",
    duration: 17.3,
    cues: [
      { at: 0.0, line: "tenu lakhaan ton chhupa ke rakhaan" },
      { at: 3.1, line: "akhaan te saja ke, tu hai meri wafa" },
      { at: 6.3, line: "rakh apna bana ke…" },
      { at: 8.9, line: "main tere laiyan, tere laiyan yaara" },
      { at: 11.9, line: "na paaveen kade dooriyan" },
    ],
  },
  tu_chahiye: {
    id: "tu_chahiye",
    title: "Tu Chahiye",
    subtitle: "morning to night",
    file: "/audio/newyear/tu_chahiye.mp3",
    duration: 11.5,
    cues: [
      { at: 0.0, line: "…ka ehsaas yun chahiye" },
      { at: 3.4, line: "tu chahiye, tu chahiye" },
      { at: 7.4, line: "shaam-o-subah tu chahiye" },
    ],
  },
  waada: {
    id: "waada",
    title: "Main Rang Sharbaton Ka (Reprise)",
    subtitle: "the promise",
    file: "/audio/newyear/waada.mp3",
    duration: 16.01,
    cues: [
      { at: 0.0, line: "hoon bhi nahi bhi hoon main woh" },
      { at: 5.5, line: "chahoge tum jaisa, ho jaunga waise" },
      { at: 10.6, line: "chaho to waada yeh le lo" },
    ],
  },
};

interface RoomCut {
  track: TrackId;
  startAt: number;
  loopStart: number;
  loopEnd: number;
  level: number;
  filterHz: number;
  breathSec?: number; // subtle pause before entering a slower emotional chapter
  fadeSec?: number;
}

/**
 * Emotional arc across the 6 rooms:
 *   welcome  → Alfaaz pt. I     ("no words can capture you")
 *   wall     → Alfaaz cont.     (continues seamlessly into "koi khaas hi nahi hai")
 *   cinema   → Mashup full      (DJ sweep right into "Tum mile, gul khile…")
 *   polaroid → Mashup hook      (keeps groove locked, loops "O Meri Laila")
 *   diary    → Tere Laiyan      (warm vinyl slow-down into "tenu lakhaan ton chhupa ke rakhaan")
 *   wish     → Tere Laiyan lift (continues seamlessly for "na paaveen kade dooriyan")
 */
export const ROOM_CUTS: Record<RoomId, RoomCut> = {
  welcome: { track: "alfaaz", startAt: 0.14, loopStart: 0.14, loopEnd: 24.12, level: 0.72, filterHz: 14500, fadeSec: 1.6 },
  wall: { track: "alfaaz", startAt: 13.7, loopStart: 0.14, loopEnd: 24.12, level: 0.88, filterHz: 18000, fadeSec: 1.1 },
  cinema: { track: "mashup", startAt: 0.05, loopStart: 0.05, loopEnd: 16.26, level: 0.78, filterHz: 18000, fadeSec: 1.35 },
  polaroid: { track: "tu_chahiye", startAt: 0.1, loopStart: 0.1, loopEnd: 11.3, level: 0.84, filterHz: 18000, breathSec: 0.15, fadeSec: 1.4 },
  diary: { track: "jhumka", startAt: 0.18, loopStart: 0.18, loopEnd: 16.88, level: 0.8, filterHz: 14800, breathSec: 0.22, fadeSec: 1.75 },
  wish: { track: "waada", startAt: 0.1, loopStart: 0.1, loopEnd: 15.85, level: 0.92, filterHz: 18000, breathSec: 0.2, fadeSec: 1.5 },
};

export interface PlaybackSnapshot {
  track: TrackId | null;
  title: string;
  subtitle: string;
  position: number;
  lyric: string;
  playing: boolean;
}

interface ActiveVoice {
  track: TrackId;
  src: AudioBufferSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  anchorCtxTime: number;
  anchorPos: number;
  loopStart: number;
  loopEnd: number;
}

function makeCosCurve(from: number, to: number, steps = 48): Float32Array<ArrayBuffer> {
  const arr = new Float32Array(new ArrayBuffer(steps * 4));
  for (let i = 0; i < steps; i++) {
    const u = i / (steps - 1);
    // Equal-power cosine interpolation feels seamless between overlapping tracks.
    const w = 0.5 - 0.5 * Math.cos(Math.PI * u);
    arr[i] = from + (to - from) * w;
  }
  return arr;
}

function computeVoicePosition(v: ActiveVoice, now: number): number {
  const dt = Math.max(0, now - v.anchorCtxTime);
  const raw = v.anchorPos + dt;
  const loopLen = Math.max(0.1, v.loopEnd - v.loopStart);
  if (raw < v.loopEnd) return raw;
  return v.loopStart + ((raw - v.loopEnd) % loopLen);
}

function lyricForPosition(track: TrackId, pos: number): string {
  const cues = TRACKS[track].cues;
  let line = cues[0]?.line ?? "";
  for (const cue of cues) {
    if (pos >= cue.at) line = cue.line;
    else break;
  }
  return line;
}

/**
 * Seamless DJ-style Web Audio crossfader for the 3-song New Year journey.
 * - Preloads raw MP3 bytes immediately (no autoplay block)
 * - Uses a gentle master compressor to level-match acoustic & DJ clips
 * - Keeps the same song flowing continuously across paired chapters
 * - Sweeps low-pass filters + equal-power curves when changing songs
 */
export function useMashup(muted: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const busRef = useRef<DynamicsCompressorNode | null>(null);
  const rawCacheRef = useRef(new Map<TrackId, Promise<ArrayBuffer>>());
  const decodedCacheRef = useRef(new Map<TrackId, Promise<AudioBuffer>>());
  const currentRef = useRef<ActiveVoice | null>(null);
  const turnRef = useRef(0);
  const playingRef = useRef(false);
  const mutedRef = useRef(muted);
  const lastRoomRef = useRef<RoomId | null>(null);

  mutedRef.current = muted;

  // Preload raw bytes so first tap starts music cleanly with zero lag.
  useEffect(() => {
    (Object.keys(TRACKS) as TrackId[]).forEach((id) => {
      if (!rawCacheRef.current.has(id)) {
        const p = fetch(TRACKS[id].file).then((r) => {
          if (!r.ok) throw new Error(`Audio load failed: ${TRACKS[id].file}`);
          return r.arrayBuffer();
        });
        p.catch(() => rawCacheRef.current.delete(id));
        rawCacheRef.current.set(id, p);
      }
    });
  }, []);

  // Smooth mute/unmute ramp (never a harsh click).
  useEffect(() => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(muted ? 0 : 1, t + 0.18);
  }, [muted]);

  // Clean shutdown on unmount.
  useEffect(() => {
    return () => {
      turnRef.current++;
      playingRef.current = false;
      currentRef.current = null;
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
      masterRef.current = null;
      busRef.current = null;
    };
  }, []);

  const ensureContext = () => {
    if (!ctxRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = mutedRef.current ? 0 : 1;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 3;
      comp.attack.value = 0.018;
      comp.release.value = 0.22;

      comp.connect(master);
      master.connect(ctx.destination);

      ctxRef.current = ctx;
      busRef.current = comp;
      masterRef.current = master;
    }
    return ctxRef.current;
  };

  const loadDecoded = (ctx: AudioContext, id: TrackId) => {
    let p = decodedCacheRef.current.get(id);
    if (!p) {
      let raw = rawCacheRef.current.get(id);
      if (!raw) {
        raw = fetch(TRACKS[id].file).then((r) => r.arrayBuffer());
        rawCacheRef.current.set(id, raw);
      }
      p = raw.then((buf) => ctx.decodeAudioData(buf.slice(0)));
      p.catch(() => decodedCacheRef.current.delete(id));
      decodedCacheRef.current.set(id, p);
    }
    return p;
  };

  /** Must be triggered from a user gesture on first call so browsers allow sound. */
  const play = useCallback(async (room: RoomId) => {
    const ctx = ensureContext();
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }
    const mine = ++turnRef.current;
    lastRoomRef.current = room;
    playingRef.current = true;
    const cut = ROOM_CUTS[room];
    const now0 = ctx.currentTime;
    const active = currentRef.current;

    // Seamless same-song continuation: adjust loop bounds, filter & level without restarting!
    if (active && active.track === cut.track) {
      const pos = computeVoicePosition(active, now0);
      active.src.loopStart = cut.loopStart;
      active.src.loopEnd = cut.loopEnd;
      active.anchorCtxTime = now0;
      active.anchorPos = pos;
      active.loopStart = cut.loopStart;
      active.loopEnd = cut.loopEnd;

      const dur = cut.fadeSec ?? 1.0;
      active.filter.frequency.cancelScheduledValues(now0);
      active.filter.frequency.setValueAtTime(Math.max(200, active.filter.frequency.value), now0);
      active.filter.frequency.exponentialRampToValueAtTime(cut.filterHz, now0 + dur);

      active.gain.gain.cancelScheduledValues(now0);
      active.gain.gain.setValueAtTime(active.gain.gain.value, now0);
      active.gain.gain.linearRampToValueAtTime(cut.level, now0 + dur);
      return;
    }

    const buffer = await loadDecoded(ctx, cut.track).catch(() => null);
    if (!buffer || mine !== turnRef.current) return;

    const t = ctx.currentTime;
    const fade = cut.fadeSec ?? 1.5;
    const breath = active ? (cut.breathSec ?? 0) : 0;

    // DJ-style sweep out on the outgoing track.
    if (active) {
      const outGain = active.gain.gain;
      const outFilter = active.filter.frequency;
      const startGain = Math.max(0.0001, outGain.value);
      const startFreq = Math.max(240, outFilter.value);

      outFilter.cancelScheduledValues(t);
      outFilter.setValueAtTime(startFreq, t);
      outFilter.exponentialRampToValueAtTime(240, t + fade);

      outGain.cancelScheduledValues(t);
      try {
        outGain.setValueCurveAtTime(makeCosCurve(startGain, 0), t, fade);
      } catch {
        outGain.setValueAtTime(startGain, t);
        outGain.linearRampToValueAtTime(0, t + fade);
      }
      try {
        active.src.stop(t + fade + 0.08);
      } catch {
        /* already stopped */
      }
    }

    // Clamp loop range safely to the actual decoded buffer duration.
    const safeEnd = Math.min(buffer.duration - 0.04, cut.loopEnd);
    const safeStart = Math.max(0, Math.min(safeEnd - 0.2, cut.loopStart));
    const entryOffset = Math.max(0, Math.min(safeEnd - 0.1, cut.startAt));

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = safeStart;
    src.loopEnd = safeEnd;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.7;
    const startAt = t + breath;
    filter.frequency.setValueAtTime(active ? 680 : 1200, startAt);
    filter.frequency.exponentialRampToValueAtTime(cut.filterHz, startAt + fade * 0.95);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    try {
      gain.gain.setValueCurveAtTime(makeCosCurve(0.0001, cut.level), startAt, fade);
    } catch {
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(cut.level, startAt + fade);
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(busRef.current!);
    src.start(startAt, entryOffset);

    currentRef.current = {
      track: cut.track,
      src,
      gain,
      filter,
      anchorCtxTime: startAt,
      anchorPos: entryOffset,
      loopStart: safeStart,
      loopEnd: safeEnd,
    };
  }, []);

  const pause = useCallback(() => {
    turnRef.current++;
    playingRef.current = false;
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0, t + 0.35);
    window.setTimeout(() => {
      if (!playingRef.current) ctx.suspend().catch(() => {});
    }, 390);
  }, []);

  const resume = useCallback(async () => {
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (!ctx || !master) {
      if (lastRoomRef.current) await play(lastRoomRef.current);
      return;
    }
    playingRef.current = true;
    await ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(mutedRef.current ? 0 : 1, t + 0.55);
  }, [play]);

  const getPlayback = useCallback((): PlaybackSnapshot => {
    const ctx = ctxRef.current;
    const v = currentRef.current;
    if (!ctx || !v || !playingRef.current || ctx.state !== "running") {
      return { track: v?.track ?? null, title: v ? TRACKS[v.track].title : "", subtitle: v ? TRACKS[v.track].subtitle : "", position: 0, lyric: "", playing: false };
    }
    const pos = computeVoicePosition(v, ctx.currentTime);
    const meta = TRACKS[v.track];
    return {
      track: v.track,
      title: meta.title,
      subtitle: meta.subtitle,
      position: pos,
      lyric: lyricForPosition(v.track, pos),
      playing: true,
    };
  }, []);

  return { play, pause, resume, getPlayback };
}
