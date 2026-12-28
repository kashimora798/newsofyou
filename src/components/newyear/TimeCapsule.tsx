import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Unlock, Mail, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import openEnvelopeVideo from "@/assets/open_envelope.webm";
import {
  loadCapsules, saveCapsules, makeCapsule, isUnlocked,
  getCountdownParts, pad2, type CapsuleLetter,
} from "@/lib/newYear";

type UnlockChoice = "newyear" | "nextyear" | "custom";

function unlockDateFor(choice: UnlockChoice, custom: string): Date | null {
  const now = new Date();
  if (choice === "newyear") return new Date(now.getFullYear() + (now.getMonth() === 0 && now.getDate() === 1 ? 0 : 1), 0, 1, 0, 0, 0, 0);
  if (choice === "nextyear") {
    const base = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
    if (base.getTime() <= now.getTime()) base.setFullYear(base.getFullYear() + 1);
    return base;
  }
  if (!custom) return null;
  const d = new Date(`${custom}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function friendlyCountdown(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return "Ready to open ✨";
  const days = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `${days}d ${pad2(h)}h to go`;
  return `${pad2(h)}:${pad2(m)} to go`;
}

const unlockLabel = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

const TimeCapsule: React.FC = () => {
  const [capsules, setCapsules] = useState<CapsuleLetter[]>(() => loadCapsules());
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [choice, setChoice] = useState<UnlockChoice>("newyear");
  const [customDate, setCustomDate] = useState("");
  const [sealing, setSealing] = useState(false);
  const [reading, setReading] = useState<CapsuleLetter | null>(null);
  const [showVideo, setShowVideo] = useState(false);

  useEffect(() => saveCapsules(capsules), [capsules]);

  const seal = () => {
    if (!body.trim()) { toast.error("Write a few words first 💌"); return; }
    const unlock = unlockDateFor(choice, customDate);
    if (!unlock || unlock.getTime() <= Date.now()) { toast.error("Pick a future unlock date ✨"); return; }
    setSealing(true);
    // Let the wax-seal animation play before it lands in the list.
    window.setTimeout(() => {
      setCapsules((prev) => [makeCapsule(title, body, unlock), ...prev]);
      setTitle(""); setBody(""); setCustomDate("");
      setSealing(false);
      toast.success("Sealed with love 💌 It will open on its day.");
    }, 1100);
  };

  const openCapsule = (c: CapsuleLetter) => {
    setReading(c);
    setShowVideo(true);
    setCapsules((prev) => prev.map((p) => (p.id === c.id ? { ...p, opened: true } : p)));
  };

  const remove = (id: string) => setCapsules((prev) => prev.filter((p) => p.id !== id));

  const ny = getCountdownParts(new Date());

  return (
    <section id="time-capsule" className="relative z-10 mx-auto w-full max-w-md px-4 pb-24 scroll-mt-6">
      <div className="text-center mb-5">
        <p className="text-amber-300 text-[11px] font-bold tracking-[0.3em] uppercase">💌 Time Capsule</p>
        <h2 className="text-white text-3xl font-black mt-1.5">A letter, sealed for the future</h2>
        <p className="text-white/60 text-sm mt-2">Write it today. Technology keeps it locked<br />until the clock strikes its day.</p>
      </div>

      {/* Composer */}
      <div className="rounded-[1.75rem] bg-white/[0.08] backdrop-blur-xl border border-white/15 p-5 shadow-2xl">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Letter title — e.g. “For our first New Year apart-together”"
          className="w-full rounded-xl bg-black/25 border border-white/10 px-4 py-3 text-white placeholder:text-white/35 text-sm outline-none focus:border-amber-300/60"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={"Dear love,\n\nRight now, in the last days of the year, I want you to know…"}
          rows={5}
          className="w-full rounded-xl bg-black/25 border border-white/10 px-4 py-3 text-white placeholder:text-white/35 text-sm outline-none focus:border-amber-300/60 mt-3 resize-none leading-relaxed"
        />

        <p className="text-white/60 text-xs font-bold tracking-widest uppercase mt-4 mb-2">Open it on</p>
        <div className="grid grid-cols-3 gap-2">
          {([
            { id: "newyear", label: `🎆 Jan 1 ${ny.celebrating ? ny.targetYear : ny.targetYear}` },
            { id: "nextyear", label: "📅 Next New Year" },
            { id: "custom", label: "🗓️ Pick a day" },
          ] as { id: UnlockChoice; label: string }[]).map((o) => (
            <button
              key={o.id}
              onClick={() => setChoice(o.id)}
              className={`rounded-xl px-2 py-2.5 text-[12px] font-bold transition active:scale-95 ${choice === o.id ? "bg-gradient-to-r from-amber-400 to-rose-500 text-white shadow-lg shadow-rose-900/40" : "bg-white/10 text-white/70"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {choice === "custom" && (
          <input type="date" value={customDate} onChange={(e) => setCustomDate(e.target.value)} className="w-full rounded-xl bg-black/25 border border-white/10 px-4 py-3 text-white text-sm outline-none mt-3 [color-scheme:dark]" />
        )}

        <motion.button
          onClick={seal}
          disabled={sealing}
          whileTap={{ scale: 0.96 }}
          className="relative w-full mt-5 h-12 rounded-2xl bg-gradient-to-r from-amber-400 via-rose-500 to-violet-600 text-white font-black text-sm shadow-lg shadow-rose-900/40 disabled:opacity-70 overflow-hidden"
        >
          {sealing ? (
            <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="inline-flex items-center gap-2">
              <span className="h-7 w-7 rounded-full bg-rose-700 border-2 border-rose-300/70 flex items-center justify-center text-[10px] shadow-inner">💞</span>
              Sealing with a wax seal…
            </motion.span>
          ) : (
            <span className="inline-flex items-center gap-2"><Lock size={16} /> Seal this letter 💌</span>
          )}
        </motion.button>
        <p className="text-white/35 text-[11px] text-center mt-3">Saved on this device · opens automatically on its date</p>
      </div>

      {/* Sealed / opened list */}
      {capsules.length > 0 && (
        <div className="mt-6 space-y-3">
          <AnimatePresence initial={false}>
            {capsules.map((c) => {
              const unlocked = isUnlocked(c);
              return (
                <motion.div key={c.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="rounded-2xl bg-white/[0.08] backdrop-blur border border-white/12 p-4 flex items-center gap-3.5">
                  <div className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${unlocked ? "bg-gradient-to-br from-amber-400 to-rose-500" : "bg-white/10"}`}>
                    {unlocked ? <Unlock className="text-white" size={20} /> : <span className="text-xl">💌</span>}
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <p className="text-white font-bold text-sm truncate">{c.title}</p>
                    <p className="text-white/55 text-xs mt-0.5">
                      {unlocked ? `Unlocked · ${unlockLabel(c.unlockAt)}` : `Opens ${unlockLabel(c.unlockAt)} · ${friendlyCountdown(c.unlockAt)}`}
                    </p>
                  </div>
                  {unlocked ? (
                    <button onClick={() => openCapsule(c)} className="px-3.5 h-9 rounded-xl bg-white text-rose-900 font-bold text-xs active:scale-95 transition shrink-0">Open ✨</button>
                  ) : (
                    <span className="px-3 h-9 rounded-xl bg-white/10 text-white/60 font-semibold text-xs flex items-center shrink-0"><Lock size={13} className="mr-1" /> Sealed</span>
                  )}
                  <button onClick={() => remove(c.id)} aria-label="Delete capsule" className="p-2 text-white/35 hover:text-rose-300 transition shrink-0"><Trash2 size={16} /></button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {capsules.length === 0 && (
        <p className="text-center text-white/40 text-sm mt-6 flex items-center justify-center gap-1.5"><Sparkles size={14} /> No capsules yet — your first sealed letter is above.</p>
      )}

      {/* Reading overlay with the app's envelope video */}
      <AnimatePresence>
        {reading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[130] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
            {showVideo ? (
              <div className="relative">
                <video src={openEnvelopeVideo} autoPlay playsInline muted onEnded={() => setShowVideo(false)} className="w-[82vw] max-w-md max-h-[80vh] object-contain rounded-2xl" />
                <button onClick={() => setShowVideo(false)} className="absolute -bottom-9 left-1/2 -translate-x-1/2 text-white/60 text-xs animate-pulse">tap to skip →</button>
              </div>
            ) : (
              <motion.div initial={{ opacity: 0, y: 24, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 140, damping: 20 }} className="relative w-full max-w-md rounded-[1.5rem] bg-[#fdf6e3] text-stone-800 p-7 shadow-2xl max-h-[82vh] overflow-y-auto">
                <button onClick={() => setReading(null)} aria-label="Close letter" className="absolute top-3 right-3 h-8 w-8 rounded-full bg-stone-200/80 flex items-center justify-center"><X size={16} /></button>
                <p className="text-[10px] font-bold tracking-[0.25em] uppercase text-rose-500 flex items-center gap-1.5"><Mail size={12} /> Time capsule · opened {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>
                <h3 className="text-2xl font-black mt-3 leading-snug">{reading.title}</h3>
                <p className="text-stone-500 text-xs mt-1">Sealed on {new Date(reading.sealedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} 💌</p>
                <div className="h-px bg-stone-300/70 my-5" />
                <p className="whitespace-pre-wrap leading-[1.9] text-[15px]">{reading.body}</p>
                <div className="h-px bg-stone-300/70 my-5" />
                <p className="text-stone-400 text-xs italic">— sealed with love, for exactly this moment ✨</p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};

export default TimeCapsule;
