import React, { useEffect, useRef, useState } from "react";
import { X, Volume2, VolumeX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import FireworksCanvas, { type FireworksHandle } from "./FireworksCanvas";
import "./journey.css";

/** Write this in your own words. It is the last thing she reads. */
const MY_NOTE = "Another year, and you are still my favourite notification.";
const ROOMS = ["welcome", "cinema", "wall", "polaroid", "diary", "wish"] as const;
const FALLBACK = "/audio/ambience.mp3";

type Shot = { url: string; date: string };

const thumb = (u: string, w: number) =>
  u.includes("/storage/v1/object/public/")
    ? `${u.replace("/object/public/", "/render/image/public/")}?width=${w}&quality=75&resize=contain`
    : u;

const Img = ({ shot, w = 500 }: { shot: Shot; w?: number }) => (
  <img src={thumb(shot.url, w)} alt={`Photo from ${shot.date}`} loading="lazy"
    onError={(e) => { if (e.currentTarget.src !== shot.url) e.currentTarget.src = shot.url; }} />
);

const Journey = ({ userId, year, onClose, onTrailer }: { userId: string | null; year: number; onClose: () => void; onTrailer: () => void }) => {
  const [room, setRoom] = useState(0);
  const [shots, setShots] = useState<Shot[]>([]);
  const [muted, setMuted] = useState(false);
  const [frame, setFrame] = useState(0);
  const [page, setPage] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const works = useRef<FireworksHandle>(null);
  const touch = useRef(0);
  const name = ROOMS[room];

  useEffect(() => {
    if (!userId) return;
    let live = true;
    (supabase as any).from("messages").select("image_url, created_at")
      .not("image_url", "is", null)
      .gte("created_at", new Date(year, 0, 1).toISOString())
      .lt("created_at", new Date(year + 1, 0, 1).toISOString())
      .order("created_at").limit(1000)
      .then(({ data }: any) => {
        if (!live || !data) return;
        // spread the picks across the whole year, not just the latest week
        const step = Math.max(1, data.length / 36);
        setShots(Array.from({ length: Math.min(36, data.length) }, (_, i) => data[Math.floor(i * step)]).map((r: any) => ({
          url: r.image_url,
          date: new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long" }),
        })));
      });
    return () => { live = false; };
  }, [userId, year]);

  // each room gets different photos; with only a few, rooms share them
  const take = (slot: number, n: number) => {
    if (!shots.length) return [];
    const mine = shots.filter((_, i) => i % 4 === slot);
    return (mine.length ? mine : shots).slice(0, n);
  };
  const film = take(0, 9), diary = take(3, 9);

  const play = (r: string) => {
    const a = audio.current;
    if (!a) return;
    a.onerror = () => { a.onerror = null; a.src = FALLBACK; a.play().catch(() => {}); };
    a.src = `/audio/newyear/${r}.mp3`;
    a.play().catch(() => {});
  };

  const go = (d: number) => {
    const next = Math.max(0, Math.min(ROOMS.length - 1, room + d));
    if (next === room) return;
    if (room === 0) document.documentElement.requestFullscreen?.().catch(() => {});
    setRoom(next);
    play(ROOMS[next]);
  };

  const close = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onClose();
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    if (name !== "cinema") return;
    setFrame(0);
    const id = setInterval(() => setFrame((f) => f + 1), 4000);
    return () => clearInterval(id);
  }, [name]);

  useEffect(() => {
    if (name !== "welcome" && name !== "wish") return;
    const id = setInterval(() => works.current?.barrage(2), 2200);
    return () => clearInterval(id);
  }, [name]);

  const empty = <p>{userId ? "Photos you share in chat will appear here." : "Sign in to see your own photos here."}</p>;

  return (
    <div className="jy" role="dialog" aria-label="New Year journey"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 70) go(dx < 0 ? 1 : -1); }}>
      <audio ref={audio} loop muted={muted} />
      <button className="jy-ico" style={{ right: 12 }} onClick={close} aria-label="Close"><X size={16} /></button>
      <button className="jy-ico" style={{ right: 54 }} onClick={() => setMuted(!muted)} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>

      <div key={name} className={`jy-room jy-${name === "polaroid" ? "cork" : name === "wish" ? "welcome" : name}`}>
        {(name === "welcome" || name === "wish") && <FireworksCanvas ref={works} className="absolute inset-0 w-full h-full pointer-events-none" />}

        {name === "welcome" && <div className="jy-mid relative">
          <h2>Happy New Year</h2>
          <p>नया साल मुबारक</p>
          <p>Before {year + 1} begins, walk through {year} with me.</p>
        </div>}

        {name === "cinema" && <>
          <div className="jy-curtain" style={{ left: 0, ["--to" as string]: "-92%" }} />
          <div className="jy-curtain" style={{ right: 0, ["--to" as string]: "92%" }} />
          <h2>Now showing: us</h2>
          <div className="jy-screen">{film.length ? <Img key={frame} shot={film[frame % film.length]} w={1000} /> : <div className="grid h-full place-items-center">{empty}</div>}</div>
          {film.length > 0 && <p>{film[frame % film.length].date}</p>}
          <button className="jy-btn relative" onClick={() => { audio.current?.pause(); onTrailer(); }}>Play the full film</button>
          <div className="jy-beam" /><div className="jy-seats" />
        </>}

        {name === "wall" && <>
          <h2>The wall of us</h2>
          {shots.length ? <div className="jy-frames">{take(1, 9).map((s) => <figure className="jy-frame" key={s.url}><Img shot={s} /><figcaption style={{ color: "#3b2a20" }}>{s.date}</figcaption></figure>)}</div> : empty}
        </>}

        {name === "polaroid" && <>
          <h2>Little days, hung up to keep</h2>
          {shots.length ? <div className="jy-line">{take(2, 9).map((s, i) => <figure className="jy-pola" style={{ animationDelay: `-${i * 0.7}s` }} key={s.url}><Img shot={s} /><figcaption>{s.date}</figcaption></figure>)}</div> : empty}
        </>}

        {name === "diary" && <div className="jy-page" key={page}>
          {diary.length ? <>
            <div>{diary[page % diary.length].date}</div>
            <Img shot={diary[page % diary.length]} w={700} />
            <button className="jy-btn" style={{ color: "#fff" }} onClick={() => setPage(page + 1)}>Turn the page</button>
          </> : empty}
        </div>}

        {name === "wish" && <div className="jy-mid relative">
          <h2>{year + 1}, with you</h2>
          <p style={{ maxWidth: 420 }}>{MY_NOTE}</p>
        </div>}
      </div>

      <div className="jy-nav">
        {room > 0 && <button className="jy-btn" onClick={() => go(-1)}>Back</button>}
        {room < ROOMS.length - 1
          ? <button className="jy-btn jy-gold" onClick={() => go(1)}>{room === 0 ? "Begin" : "Next"}</button>
          : <button className="jy-btn jy-gold" onClick={close}>Finish</button>}
      </div>
    </div>
  );
};

export default Journey;
