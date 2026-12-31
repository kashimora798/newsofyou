import React, { Suspense, lazy, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import {
  isNewYearFilmSeason,
  isNewYearFilmSeen,
  markNewYearFilmSeen,
} from "@/lib/newYear";

// Lazy-loaded so /chat and /home pay zero WebGL2 JS cost outside auto-play
const NewYearFilm = lazy(() => import("./film/NewYearFilm"));

/**
 * Automatically plays the full New Year hierarchical film (FormFlux WebGL2
 * chapters + Main Rang Sharbaton Ka full-screen finale) once when a signed-in
 * partner logs in for the first time after New Year begins (Jan 1 00:00 local).
 */
const NewYearFilmGate: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole(user?.id);
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [activeYear, setActiveYear] = useState(() => new Date().getFullYear());

  const onEligibleRoute = location.pathname === "/chat" || location.pathname === "/home";

  useEffect(() => {
    if (authLoading || roleLoading || !user || role === "demo" || !onEligibleRoute) {
      return;
    }

    const check = () => {
      const now = new Date();
      if (!isNewYearFilmSeason(now)) return;
      const year = now.getFullYear();
      if (!isNewYearFilmSeen(user.id, year)) {
        setActiveYear(year);
        setOpen(true);
      }
    };

    check();
    const id = window.setInterval(check, 15000);
    return () => window.clearInterval(id);
  }, [user, role, authLoading, roleLoading, onEligibleRoute]);

  const handleComplete = () => {
    if (user) markNewYearFilmSeen(user.id, activeYear);
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && user && (
        <Suspense fallback={<div className="fixed inset-0 z-[120] bg-[#050408]" />}>
          <NewYearFilm
            year={activeYear}
            mineName="Kratagya"
            theirName="Anshika"
            autoLaunch
            onComplete={handleComplete}
          />
        </Suspense>
      )}
    </AnimatePresence>
  );
};

export default NewYearFilmGate;
