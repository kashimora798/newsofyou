import { useEffect, useState } from "react";
import { getCountdownParts, type CountdownParts } from "@/lib/newYear";

/** Ticks every 250ms so the seconds feel alive but the tab stays cheap. */
export function useNewYearCountdown(): CountdownParts {
  const [parts, setParts] = useState<CountdownParts>(() => getCountdownParts(new Date()));

  useEffect(() => {
    const tick = () => setParts(getCountdownParts(new Date()));
    tick();
    const id = setInterval(tick, 250);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return parts;
}
