import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ChevronDown, Flower2, Leaf, Moon, Sprout, Sun, TreeDeciduous, type LucideIcon } from "lucide-react";

interface PlantStage {
  key: string;
  label: string;
  Icon: LucideIcon;
  tone: string;
  statusMessage: string;
}

const STAGES: PlantStage[] = [
  {
    key: "wilting",
    label: "Wilting",
    Icon: Moon,
    tone: "text-muted-foreground bg-secondary",
    statusMessage: "Send a quiet hello to bring it back to life.",
  },
  {
    key: "sleeping",
    label: "Resting",
    Icon: Sprout,
    tone: "text-muted-foreground bg-secondary",
    statusMessage: "No messages yet today — waiting for the first note.",
  },
  {
    key: "growing",
    label: "Growing",
    Icon: Leaf,
    tone: "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10",
    statusMessage: "Just sprouting. Keep the conversation going.",
  },
  {
    key: "healthy",
    label: "Healthy",
    Icon: TreeDeciduous,
    tone: "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10",
    statusMessage: "Steady roots — growing nicely today.",
  },
  {
    key: "blooming",
    label: "Blooming",
    Icon: Flower2,
    tone: "text-primary bg-primary/10",
    statusMessage: "In full bloom today.",
  },
  {
    key: "thriving",
    label: "Thriving",
    Icon: Sun,
    tone: "text-primary bg-primary/10",
    statusMessage: "Thirty-plus messages today and completely thriving.",
  },
];

function getStage(todayCount: number, daysSinceLastMessage: number): PlantStage {
  if (daysSinceLastMessage >= 2) return STAGES[0];
  if (todayCount === 0) return STAGES[1];
  if (todayCount <= 5) return STAGES[2];
  if (todayCount <= 15) return STAGES[3];
  if (todayCount <= 30) return STAGES[4];
  return STAGES[5];
}

const Tamagotchi: React.FC = () => {
  const [stage, setStage] = useState<PlantStage>(STAGES[1]);
  const [expanded, setExpanded] = useState(false);
  const [todayCount, setTodayCount] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const [{ count }, { data: lastMsg }] = await Promise.all([
        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .gte("created_at", todayStart.toISOString()),
        supabase
          .from("messages")
          .select("created_at")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      const msgCount = count ?? 0;
      setTodayCount(msgCount);

      const daysSince = lastMsg?.created_at
        ? Math.floor((Date.now() - new Date(lastMsg.created_at).getTime()) / 86400000)
        : 99;

      setStage(getStage(msgCount, daysSince));
    };
    fetchData();
  }, []);

  const StageIcon = stage.Icon;

  return (
    <div className="home-card w-full overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="home-btn-press flex w-full items-center gap-3.5 p-4 sm:p-5 text-left"
      >
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stage.tone}`}>
          <StageIcon className="h-5 w-5" strokeWidth={1.75} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            Relationship plant
          </p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground tabular-nums">
            {stage.label} · {todayCount} {todayCount === 1 ? "message" : "messages"} today
          </p>
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground ${expanded ? "rotate-180" : ""}`}
          strokeWidth={1.75}
          style={{ transition: "transform 180ms cubic-bezier(0.23, 1, 0.32, 1)" }}
        />
      </button>

      {expanded && (
        <div className="border-t border-border/70 px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            {stage.statusMessage}
          </p>
          <div className="mt-3 grid grid-cols-6 gap-1.5">
            {STAGES.map((s) => {
              const Icon = s.Icon;
              const active = s.key === stage.key;
              return (
                <div
                  key={s.key}
                  className={`flex flex-col items-center gap-1 rounded-lg py-2 ${
                    active ? "bg-primary/10 text-primary" : "text-muted-foreground/55"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  <span className="text-[10.5px] font-medium truncate max-w-full px-0.5">
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default Tamagotchi;
