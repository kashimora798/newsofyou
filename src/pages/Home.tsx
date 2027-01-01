import React, { useEffect, useState, useMemo } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { usePartner } from "@/hooks/usePartner";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useUnreadCount } from "@/hooks/useUnreadCount";
import { usePartnerAwayMessage } from "@/hooks/usePartnerAwayMessage";
import { checkNewYear, useWaiterAchievement } from "@/hooks/useSecretAchievements";
import { getThemeById } from "@/lib/chatThemes";
import { daysTogether } from "@/lib/anniversary";
import { formatLastSeen } from "@/lib/dateUtils";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  LogOut,
  Loader2,
  ChevronRight,
  Bookmark,
  Bell,
  CalendarDays,
  Heart,
  CheckSquare,
  Trophy,
  Gamepad2,
  BarChart3,
  Mail,
  Send,
  MessageCircle,
  Clapperboard,
} from "lucide-react";
import BottomNav from "@/components/layout/BottomNav";
import StreakCounter from "@/components/home/StreakCounter";
import OnThisDay from "@/components/home/OnThisDay";
import AiSummary from "@/components/home/AiSummary";
import DailyQuestion from "@/components/home/DailyQuestion";
import Tamagotchi from "@/components/home/Tamagotchi";
import ReminderWidget from "@/components/home/ReminderWidget";
import CalendarWidget from "@/components/home/CalendarWidget";
import ComplimentPopup from "@/components/home/ComplimentPopup";
import { useCompliments } from "@/hooks/useCompliments";
import DailyChecklistWidget from "@/components/home/DailyChecklistWidget";
import AnniversaryBanner from "@/components/home/AnniversaryBanner";
import NewYearBanner from "@/components/home/NewYearBanner";
import JournalCard from "@/components/home/JournalCard";
import "@/components/home/home.css";

const QUICK_LINKS = [
  { path: "/vault", icon: Clapperboard, label: "Vault" },
  { path: "/games", icon: Gamepad2, label: "Games" },
  { path: "/stats", icon: BarChart3, label: "Stats" },
  { path: "/bookmarks", icon: Bookmark, label: "Bookmarks" },
  { path: "/reminders", icon: Bell, label: "Reminders" },
  { path: "/calendar", icon: CalendarDays, label: "Calendar" },
  { path: "/compliments", icon: Heart, label: "Compliments" },
  { path: "/daily-checklist", icon: CheckSquare, label: "Checklist" },
  { path: "/achievements", icon: Trophy, label: "Achievements" },
  { path: "/letter-collection", icon: Mail, label: "Letters" },
  { path: "/scheduled-messages", icon: Send, label: "Scheduled" },
] as const;

const Home: React.FC = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();

  if (authLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  const handleSignOut = async () => {
    await signOut();
    navigate("/you/login", { replace: true });
  };

  return <HomeView userId={user.id} onSignOut={handleSignOut} />;
};

const HomeView: React.FC<{ userId: string; onSignOut: () => void }> = ({ userId, onSignOut }) => {
  const navigate = useNavigate();
  const partner = usePartner(userId);
  const currentUser = useCurrentUser(userId);
  const unreadCount = useUnreadCount(userId);
  const [lastMessage, setLastMessage] = useState<string | null>(null);
  const [lastMessageTime, setLastMessageTime] = useState<string | null>(null);
  const [chatTheme, setChatTheme] = useState("default");
  const partnerAwayMessage = usePartnerAwayMessage(
    partner?.user_id,
    partner?.is_online,
    partner?.last_seen,
  );
  const { surpriseCompliment, dismissSurprise, checkSurprise } = useCompliments();

  useWaiterAchievement(userId, partner?.is_online);

  useEffect(() => {
    const timer = setTimeout(() => {
      checkSurprise();
    }, 1200);
    return () => clearTimeout(timer);
  }, [checkSurprise]);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("chat_user_settings")
        .select("chat_theme")
        .eq("user_id", userId)
        .maybeSingle();
      if (data) setChatTheme((data as { chat_theme?: string }).chat_theme ?? "default");
    };
    load();
  }, [userId]);

  useEffect(() => {
    const t = setTimeout(() => checkNewYear(userId), 3000);
    return () => clearTimeout(t);
  }, [userId]);

  useEffect(() => {
    const fetchLast = async () => {
      try {
        const { data } = await supabase
          .from("messages")
          .select("content, created_at, user_id, image_url, gif_url, sticker_url, file_name, video")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (data) {
          const row = data as typeof data & {
            gif_url?: string | null;
            sticker_url?: string | null;
            file_name?: string | null;
          };
          const preview =
            row.content ||
            (row.image_url ? "Photo" : "") ||
            (row.video ? "Video" : "") ||
            (row.gif_url ? "GIF" : "") ||
            (row.sticker_url ? "Sticker" : "") ||
            (row.file_name ? row.file_name : "") ||
            "Message";
          setLastMessage(preview);
          setLastMessageTime(row.created_at);
        }
      } catch {
        // Non-critical — silently ignore
      }
    };
    const timer = setTimeout(fetchLast, 350);
    return () => clearTimeout(timer);
  }, [userId]);

  const themeConfig = getThemeById(chatTheme);

  const meName = currentUser?.name?.trim() || "...";
  const partnerName = partner?.name?.trim() || "...";
  const meInitial = meName !== "..." ? meName.charAt(0) : "?";
  const partnerInitial = partnerName !== "..." ? partnerName.charAt(0) : "?";
  const lastSeenLabel = formatLastSeen(partner?.last_seen ?? null);

  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
      }).format(new Date()),
    [],
  );

  const totalDays = daysTogether();
  const isPartnerOnline = Boolean(partner?.is_online && partner?.activity_state !== "offline");
  const isPartnerAway = isPartnerOnline && (partner?.activity_state === "away" || partner?.activity_state === "idle");

  return (
    <div className={`home-shell flex flex-col h-dvh ${themeConfig.cssClass}`}>
      {/* Header — quiet, grounded, single-line hierarchy */}
      <header className="home-header shrink-0 border-b border-border/70 bg-background/95 backdrop-blur-md pb-3.5">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] leading-tight text-foreground truncate">
              {meName}
            </h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground truncate tabular-nums">
              {todayLabel} · {totalDays.toLocaleString()} days together
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="home-btn-press flex h-10 w-10 items-center justify-center rounded-full"
              aria-label="Open profile and settings"
            >
              <Avatar className="h-9 w-9 border border-border">
                <AvatarImage src={currentUser?.profileurl ?? ""} alt={meName} />
                <AvatarFallback className="bg-secondary text-foreground text-[13px] font-semibold">
                  {meInitial}
                </AvatarFallback>
              </Avatar>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="home-btn-press home-icon-btn flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {/* Main scroll area */}
      <main className="home-scroll flex-1 overflow-y-auto py-5 sm:py-6 scrollbar-thin">
        <div className="home-enter mx-auto w-full max-w-5xl space-y-5 pb-4">
          {/* Seasonal banners (each renders null outside its window) */}
          <div className="space-y-3 empty:hidden">
            <NewYearBanner />
            <AnniversaryBanner />
          </div>

          {/* Primary workspace — single column on phone, balanced 12-col grid on desktop */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5 lg:items-start">
            {/* Primary column */}
            <div className="flex flex-col gap-4 lg:col-span-7">
              {/* Hero Conversation Card */}
              <button
                type="button"
                onClick={() => navigate("/chat")}
                className="home-card home-interactive home-hero-card w-full p-4 sm:p-5 text-left"
              >
                <div className="flex items-center gap-3.5 sm:gap-4">
                  <div className="relative shrink-0">
                    <Avatar className="h-14 w-14 border border-border">
                      <AvatarImage src={partner?.profileurl ?? ""} alt={partnerName} />
                      <AvatarFallback className="bg-secondary text-foreground text-lg font-semibold">
                        {partnerInitial}
                      </AvatarFallback>
                    </Avatar>
                    {isPartnerOnline && (
                      <span
                        className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-card ${
                          isPartnerAway ? "bg-amber-500" : "bg-online"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-foreground truncate">
                        {partnerName}
                      </h2>
                      {lastMessageTime && (
                        <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
                          {formatLastSeen(lastMessageTime)}
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 text-[13px] truncate">
                      {partnerAwayMessage ? (
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                          {partnerAwayMessage}
                        </span>
                      ) : isPartnerOnline ? (
                        isPartnerAway ? (
                          <span className="text-amber-600 dark:text-amber-400 font-medium">Away</span>
                        ) : (
                          <span className="text-online font-medium">Online</span>
                        )
                      ) : (
                        <span className="text-muted-foreground">
                          {lastSeenLabel === "offline" ? "Offline" : `Last seen ${lastSeenLabel}`}
                        </span>
                      )}
                    </p>

                    {lastMessage ? (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[14px] text-foreground/85 truncate">
                        <MessageCircle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                        <span className="truncate">{lastMessage}</span>
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[14px] text-muted-foreground">
                        Open conversation
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {unreadCount > 0 && (
                      <span className="flex h-6 min-w-[24px] items-center justify-center rounded-full bg-primary px-2 text-[12px] font-semibold text-primary-foreground tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                    <ChevronRight
                      className="home-hero-chevron h-5 w-5 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                  </div>
                </div>
              </button>

              {/* Our Journal */}
              <JournalCard />

              {/* Daily Question */}
              <DailyQuestion />

              {/* On This Day */}
              <OnThisDay />
            </div>

            {/* Secondary column */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              <DailyChecklistWidget />
              <ReminderWidget />
              <CalendarWidget />
              <StreakCounter />
              <Tamagotchi />
              <AiSummary />
            </div>
          </div>

          {/* Directory — clean 2x5 on phone, 5x2 on desktop, single monochrome icon language */}
          <section aria-labelledby="home-explore-heading" className="pt-2">
            <h2
              id="home-explore-heading"
              className="mb-3 px-0.5 text-[15px] font-semibold tracking-[-0.015em] text-foreground"
            >
              Spaces
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {QUICK_LINKS.map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => navigate(link.path)}
                  className="home-card home-interactive home-tile flex h-[54px] items-center gap-2.5 px-3 text-left"
                >
                  <link.icon
                    className="home-tile-icon h-[18px] w-[18px] shrink-0 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                  <span className="min-w-0 flex-1 text-[13.5px] font-medium text-foreground truncate">
                    {link.label}
                  </span>
                  <ChevronRight
                    className="home-tile-chevron hidden sm:block h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-40"
                    strokeWidth={1.75}
                  />
                </button>
              ))}
            </div>
          </section>
        </div>
      </main>

      <ComplimentPopup
        compliment={surpriseCompliment}
        onDismiss={dismissSurprise}
      />
      <BottomNav />
    </div>
  );
};

export default Home;
