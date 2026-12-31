import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getStreakCelebratedDate, setStreakCelebratedDate } from "@/hooks/useSecretAchievements";
import StreakCelebration from "@/components/home/StreakCelebration";
import { getStreakData, localDateStr } from "@/hooks/useStreakState";
import { Flame, Trophy } from "lucide-react";
import { format } from "date-fns";

const StreakCounter: React.FC = () => {
  const { user } = useAuth();
  const [currentStreak, setCurrentStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [todayCount, setTodayCount] = useState(0);
  const [breakDate, setBreakDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCelebration, setShowCelebration] = useState(false);

  const calculate = useCallback(async () => {
    if (!user?.id) return;

    try {
      const data = await getStreakData(user.id);
      setCurrentStreak(data.currentStreak);
      setLongestStreak(data.longestStreak);
      setTodayCount(data.todayCount);
      setBreakDate(data.streakBrokenOn);

      if (data.currentStreak > 0) {
        const todayStr = localDateStr();
        const lastCelebratedDate = await getStreakCelebratedDate(user.id);
        if (lastCelebratedDate !== todayStr) {
          setShowCelebration(true);
          await setStreakCelebratedDate(user.id, todayStr);
        }
      }
    } catch {
      // Never crash Home for a streak error
    }

    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const initialTimer = setTimeout(calculate, 900);
    const interval = setInterval(calculate, 300000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [calculate, user?.id]);

  if (loading) return null;

  const hasMessages = todayCount > 0;

  return (
    <>
      <div className="home-card p-4 sm:p-5">
        <div className="mb-3.5 flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Daily streak
          </h3>
          <span
            className={`text-[12px] font-medium tabular-nums ${
              hasMessages ? "text-online" : "text-muted-foreground"
            }`}
          >
            {todayCount} {todayCount === 1 ? "msg" : "msgs"} today
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x divide-border/70">
          <div className="pr-4">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Flame className="h-3.5 w-3.5 text-primary" strokeWidth={1.75} />
              <span className="text-[12px]">Current</span>
            </div>
            <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums">
              {currentStreak}
              <span className="ml-1 text-[13px] font-normal text-muted-foreground">
                {currentStreak === 1 ? "day" : "days"}
              </span>
            </p>
          </div>

          <div className="pl-4">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Trophy className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="text-[12px]">Longest</span>
            </div>
            <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums">
              {longestStreak}
              <span className="ml-1 text-[13px] font-normal text-muted-foreground">
                {longestStreak === 1 ? "day" : "days"}
              </span>
            </p>
          </div>
        </div>

        <p className="mt-3.5 border-t border-border/70 pt-3 text-[12.5px] text-muted-foreground">
          {hasMessages
            ? `Active — ${currentStreak} day${currentStreak === 1 ? "" : "s"} and counting.`
            : "Send a message today to keep the streak going."}
          {breakDate && (
            <span className="mt-1 block text-destructive/80">
              Last pause on {format(new Date(`${breakDate}T00:00:00`), "MMM d, yyyy")}.
            </span>
          )}
        </p>
      </div>

      {showCelebration && (
        <StreakCelebration
          streakCount={currentStreak}
          onDismiss={() => setShowCelebration(false)}
        />
      )}
    </>
  );
};

export default StreakCounter;
