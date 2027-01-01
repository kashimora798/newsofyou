/**
 * VoiceNoteBubble
 *
 * Custom audio player for voice_note messages with collapsible Gemini transcript.
 */

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Play, Pause, FileText, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const BARS = 24;
const BAR_HEIGHTS = [
  0.4, 0.7, 1, 0.8, 0.5, 0.9, 0.6, 1, 0.7, 0.4,
  0.8, 1, 0.6, 0.9, 0.5, 0.7, 1, 0.8, 0.4, 0.6,
  0.9, 0.7, 0.5, 0.8,
];

interface VoiceNoteBubbleProps {
  messageId?: string;
  initialTranscript?: string | null;
  src: string;
  mimeType?: string;
  recordedDuration?: number;
  isOwn: boolean;
  isSecret?: boolean;
}

function formatTime(s: number): string {
  if (!isFinite(s)) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export const VoiceNoteBubble: React.FC<VoiceNoteBubbleProps> = ({
  messageId,
  initialTranscript,
  src,
  mimeType,
  recordedDuration,
  isOwn,
  isSecret = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(recordedDuration ?? 0);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);

  const [transcript, setTranscript] = useState<string | null>(initialTranscript ?? null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeErr, setTranscribeErr] = useState<string | null>(null);

  useEffect(() => {
    if (initialTranscript && !transcript) setTranscript(initialTranscript);
  }, [initialTranscript, transcript]);

  useEffect(() => {
    const audio = new Audio(src);
    if (mimeType) audio.setAttribute("type", mimeType);
    audioRef.current = audio;

    const onMeta = () => {
      if (isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onEnded = () => {
      setPlaying(false);
      setElapsed(0);
      setProgress(0);
    };
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnded);
    audio.load();

    return () => {
      audio.pause();
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnded);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [src, mimeType]);

  const tick = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const ct = audio.currentTime;
    const dur = isFinite(audio.duration) ? audio.duration : duration;
    setElapsed(ct);
    setProgress(dur > 0 ? ct / dur : 0);
    if (!audio.paused) rafRef.current = requestAnimationFrame(tick);
  }, [duration]);

  const togglePlay = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().then(() => {
        setPlaying(true);
        rafRef.current = requestAnimationFrame(tick);
      }).catch(() => {});
    } else {
      audio.pause();
      setPlaying(false);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    }
  }, [tick]);

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const dur = isFinite(audio.duration) ? audio.duration : duration;
    audio.currentTime = ratio * dur;
    setProgress(ratio);
    setElapsed(ratio * dur);
  };

  const handleTranscriptToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (transcript) {
      setShowTranscript((v) => !v);
      return;
    }
    if (!messageId || transcribing || isSecret || messageId.startsWith("tmp_")) return;
    setTranscribing(true);
    setTranscribeErr(null);
    try {
      const { data, error } = await supabase.functions.invoke("ai-transcribe-voice", {
        body: { messageId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (data?.transcript) {
        setTranscript(data.transcript);
        setShowTranscript(true);
      }
    } catch (err: unknown) {
      setTranscribeErr(err instanceof Error ? err.message : "Could not transcribe.");
    } finally {
      setTranscribing(false);
    }
  };

  const accent = isOwn ? "bg-foreground/25" : "bg-primary/25";
  const accentFill = isOwn ? "bg-primary" : "bg-primary";

  return (
    <div className="min-w-[196px] max-w-[260px]">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          className="chat-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          aria-label={playing ? "Pause voice note" : "Play voice note"}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
        </button>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div
            className="flex h-6 cursor-pointer items-center gap-[2px]"
            onClick={handleScrub}
          >
            {Array.from({ length: BARS }).map((_, i) => {
              const filled = i / BARS <= progress;
              const h = (BAR_HEIGHTS[i % BAR_HEIGHTS.length] ?? 0.5) * 100;
              return (
                <div
                  key={i}
                  className={`w-[3px] rounded-full ${filled ? accentFill : accent}`}
                  style={{
                    height: `${h}%`,
                    transition: "background-color 120ms ease",
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[10.5px] text-muted-foreground tabular-nums">
            <span>{formatTime(elapsed)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
      </div>

      {/* Collapsible Transcript pill */}
      {messageId && !isSecret && !messageId.startsWith("tmp_") && (
        <div className="mt-2">
          <button
            type="button"
            onClick={handleTranscriptToggle}
            disabled={transcribing}
            className="chat-btn inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/85 px-2.5 py-1 text-[11px] font-medium text-foreground disabled:opacity-60"
          >
            {transcribing ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin text-primary" />
                Transcribing…
              </>
            ) : transcript ? (
              <>
                <FileText className="h-3 w-3 text-primary" strokeWidth={1.85} />
                {showTranscript ? "Hide transcript" : "Transcript"}
                {showTranscript ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </>
            ) : (
              <>
                <FileText className="h-3 w-3 text-muted-foreground" strokeWidth={1.85} />
                Transcribe
              </>
            )}
          </button>

          {transcribeErr && (
            <p className="mt-1 text-[11px] text-destructive">{transcribeErr}</p>
          )}

          {showTranscript && transcript && (
            <p className="chat-panel-in mt-1.5 rounded-xl border border-border/70 bg-card px-2.5 py-2 text-[12.5px] leading-relaxed text-foreground select-text">
              {transcript}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default VoiceNoteBubble;
