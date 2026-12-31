/**
 * Shared gesture-unlocked audio pool for the New Year Film and 2026 Trailer.
 * Calling `primeFilmAudio()` synchronously inside the "Surprise" or "2026 trailer"
 * click handler preserves the browser's user-activation token across React.lazy()
 * imports so sound starts automatically on Chrome, Safari, and mobile phones.
 */

export type FilmTrackKey = "alfaaz" | "mashup" | "tu_chahiye" | "jhumka" | "waada";

export const FILM_TRACK_KEYS: FilmTrackKey[] = [
  "alfaaz",
  "mashup",
  "tu_chahiye",
  "jhumka",
  "waada",
];

export const FILM_TRACK_URLS: Record<FilmTrackKey, string> = {
  alfaaz: "/audio/newyear/alfaaz.mp3",
  mashup: "/audio/newyear/mashup.mp3",
  tu_chahiye: "/audio/newyear/tu_chahiye.mp3",
  jhumka: "/audio/newyear/jhumka.mp3",
  waada: "/audio/newyear/waada.mp3",
};

const pool: Partial<Record<FilmTrackKey, HTMLAudioElement>> = {};
let unlocked = false;

export function getFilmAudio(key: FilmTrackKey): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  if (!pool[key]) {
    const a = new Audio();
    a.loop = true;
    a.preload = "none";
    a.volume = 0;
    a.crossOrigin = "anonymous";
    a.src = FILM_TRACK_URLS[key];
    pool[key] = a;
  }
  return pool[key]!;
}

/**
 * Call synchronously inside a click/tap handler before lazy-opening the film or trailer.
 */
export function primeFilmAudio(startTrack: FilmTrackKey = "alfaaz"): boolean {
  if (typeof Audio === "undefined") return false;
  const el = getFilmAudio(startTrack);
  if (!el) return false;
  el.preload = "auto";
  el.volume = 0.62;
  try {
    const p = el.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        unlocked = true;
      }).catch(() => {});
    } else {
      unlocked = true;
    }
    return true;
  } catch {
    return false;
  }
}

export function isFilmAudioUnlocked(): boolean {
  return unlocked;
}

export function pauseAllFilmAudio(): void {
  FILM_TRACK_KEYS.forEach((k) => {
    const el = pool[k];
    if (el) {
      try {
        el.pause();
        el.volume = 0;
      } catch {
        /* ignore */
      }
    }
  });
}
