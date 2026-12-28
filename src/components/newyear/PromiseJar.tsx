import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Plus } from "lucide-react";
import { loadPromises, savePromises, ORB_COLORS, type PromiseOrb } from "@/lib/newYear";

/**
 * The 2027 Promise Jar — every resolution becomes a glowing orb.
 * Tap an orb to read it. Stored on-device.
 */
const PromiseJar: React.FC = () => {
  const [promises, setPromises] = useState<PromiseOrb[]>(() => loadPromises());
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<PromiseOrb | null>(null);
  const [shaking, setShaking] = useState(false);

  useEffect(() => savePromises(promises), [promises]);

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    const orb: PromiseOrb = {
      id: `${Date.now()}-${promises.length}`,
      text,
      createdAt: new Date().toISOString(),
      color: ORB_COLORS[promises.length % ORB_COLORS.length],
    };
    setPromises((p) => [...p, orb]);
    setDraft("");
    setShaking(true);
    window.setTimeout(() => setShaking(false), 600);
  };

  const remove = (id: string) => {
    setPromises((p) => p.filter((o) => o.id !== id));
    setSelected(null);
  };

  return (
    <section className="relative z-10 mx-auto w-full max-w-md px-4 pb-4">
      <div className="text-center mb-4">
        <p className="text-amber-300 text-[11px] font-bold tracking-[0.3em] uppercase">✨ Promise Jar · 2027</p>
        <h2 className="text-white text-2xl font-black mt-1.5">Fill the jar with promises</h2>
      </div>

      <motion.div
        animate={shaking ? { rotate: [0, -2.5, 2.5, -1.5, 0] } : { rotate: 0 }}
        transition={{ duration: 0.55 }}
        className="relative mx-auto w-[240px] h-[270px]"
      >
        {/* Jar body */}
        <div className="absolute inset-x-3 top-7 bottom-0 rounded-b-[3rem] rounded-t-2xl border-2 border-white/25 bg-white/[0.07] backdrop-blur-md shadow-[inset_0_0_30px_rgba(255,255,255,0.08)] overflow-hidden">
          {/* Orbs pile from the bottom */}
          <div className="absolute bottom-2 inset-x-2 flex flex-wrap-reverse content-start gap-1.5 justify-center max-h-[88%] overflow-hidden">
            <AnimatePresence>
              {promises.map((o, i) => (
                <motion.button
                  key={o.id}
                  layout
                  initial={{ opacity: 0, y: -90, scale: 0.4 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.4 }}
                  transition={{ type: "spring", stiffness: 220, damping: 17 + (i % 4) }}
                  onClick={() => setSelected(o)}
                  aria-label={`Promise: ${o.text}`}
                  className="h-9 w-9 rounded-full shrink-0 shadow-[0_0_16px_currentColor] active:scale-90 transition"
                  style={{ background: `radial-gradient(circle at 32% 28%, #ffffffcc, ${o.color} 55%, ${o.color}dd)`, color: o.color }}
                />
              ))}
            </AnimatePresence>
            {promises.length === 0 && (
              <p className="text-white/35 text-xs text-center px-6 pt-16 leading-relaxed">The jar is empty…<br />add your first promise for 2027 ✨</p>
            )}
          </div>
          {/* Glass shine */}
          <div className="absolute left-4 top-4 bottom-10 w-3 rounded-full bg-white/15 blur-[2px] pointer-events-none" />
        </div>
        {/* Lid */}
        <div className="absolute -top-0 left-1/2 -translate-x-1/2 w-[150px] h-9 rounded-t-xl rounded-b-md bg-gradient-to-b from-amber-300 to-amber-500 shadow-lg flex items-center justify-center">
          <span className="text-amber-900 text-[10px] font-black tracking-[0.2em] uppercase">Promises · {new Date().getFullYear() + 1}</span>
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {selected ? (
          <motion.div key="sel" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="rounded-2xl bg-white/[0.09] backdrop-blur border border-white/15 p-4 mt-4 text-center">
            <p className="text-white font-semibold leading-relaxed">“{selected.text}”</p>
            <p className="text-white/40 text-[11px] mt-1.5">{new Date(selected.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}</p>
            <div className="flex justify-center gap-2 mt-3">
              <button onClick={() => setSelected(null)} className="px-3.5 h-8 rounded-lg bg-white/10 text-white text-xs font-bold active:scale-95 transition">Back to jar</button>
              <button onClick={() => remove(selected.id)} className="px-3.5 h-8 rounded-lg bg-rose-500/25 text-rose-200 text-xs font-bold active:scale-95 transition">Release it</button>
            </div>
          </motion.div>
        ) : (
          <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex gap-2 mt-4">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && add()}
              placeholder="I promise to…"
              className="flex-1 rounded-xl bg-white/[0.09] border border-white/15 px-4 py-3 text-white placeholder:text-white/35 text-sm outline-none focus:border-amber-300/60"
            />
            <button onClick={add} className="px-4 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-white font-black text-sm flex items-center gap-1 active:scale-95 transition shadow-lg shadow-rose-900/30">
              <Plus size={16} /> Add
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="text-center text-white/35 text-xs mt-3 flex items-center justify-center gap-1.5"><Sparkles size={12} /> {promises.length} promise{promises.length === 1 ? "" : "s"} glowing in your jar</p>
    </section>
  );
};

export default PromiseJar;
