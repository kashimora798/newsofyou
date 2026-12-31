import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import PresenceStatus from "./PresenceStatus";
import {
  Search,
  ArrowLeft,
  LogOut,
  Eye,
  EyeOff,
  VenetianMask,
  Heart,
  MoreVertical,
  User,
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import type { ThemeEffectsConfig } from "@/hooks/useThemeEffects";

interface ChatHeaderProps {
  partner: Tables<"user_status"> | null;
  partnerTyping: boolean;
  partnerRecording?: boolean;
  onSearchToggle?: () => void;
  onProfileToggle?: () => void;
  onSecretTap?: () => void;
  immersiveMode?: boolean;
  onImmersiveToggle?: () => void;
  showImmersiveButton?: boolean;
  themeEffects?: ThemeEffectsConfig;
  canBanPartner?: boolean;
  onBanPartner?: () => void;
  banButtonTitle?: string;
  partnerAwayMessage?: string | null;
  showDecoyButton?: boolean;
  onDecoy?: () => void;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({
  partner,
  partnerTyping,
  partnerRecording,
  onSearchToggle,
  onProfileToggle,
  onSecretTap,
  immersiveMode,
  onImmersiveToggle,
  showImmersiveButton,
  themeEffects,
  partnerAwayMessage,
  showDecoyButton,
  onDecoy,
}) => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Rapid triple-tap opens a fortune cookie; settled single tap opens profile.
  const tapCount = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visitorSeed = useRef(Math.floor(Math.random() * 9000 + 1000));

  useEffect(() => {
    if (!menuOpen) return;
    const onDocDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDocDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDocDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const handleTitleTap = () => {
    tapCount.current += 1;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    if (tapCount.current >= 3) {
      tapCount.current = 0;
      onSecretTap?.();
      return;
    }
    tapTimer.current = setTimeout(() => {
      if (tapCount.current === 1) onProfileToggle?.();
      tapCount.current = 0;
    }, 320);
  };

  const handleLogout = () => {
    setMenuOpen(false);
    // Start instant local logout & redirect immediately — zero wait on slow networks.
    void signOut().finally(() => {
      window.location.replace("/you/login");
    });
  };

  const displayName = partner?.name?.trim() || "Loading…";
  const themedName = themeEffects ? themeEffects.headerTitle(displayName) : displayName;
  const isOnline = Boolean(partner?.is_online && partner?.activity_state !== "offline");
  const isAway = isOnline && (partner?.activity_state === "away" || partner?.activity_state === "idle");

  return (
    <header className="chat-header-bar glass-chat-header relative shrink-0 z-30">
      {/* Subtle theme decoration overlays */}
      {themeEffects?.headerDecoration === "classified" && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center opacity-[0.06] select-none">
          <span
            className="rotate-[-15deg] text-[52px] font-bold tracking-[12px] text-destructive"
            style={{ fontFamily: "monospace" }}
          >
            CLASSIFIED
          </span>
        </div>
      )}
      {themeEffects?.headerDecoration === "glitch" && (
        <div className="theme-header-glitch pointer-events-none absolute inset-0" />
      )}
      {themeEffects?.headerDecoration === "hearts" && (
        <Heart
          className="pointer-events-none absolute right-28 top-1/2 h-5 w-5 -translate-y-1/2 text-primary/20"
          strokeWidth={1.5}
          aria-hidden="true"
        />
      )}

      <div className="relative z-10 mx-auto flex h-11 w-full max-w-3xl items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={() => navigate("/home")}
          aria-label="Back to home"
          className="chat-btn chat-btn-hover flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground"
        >
          <ArrowLeft className="h-[20px] w-[20px]" strokeWidth={1.85} />
        </button>

        {/* Partner identity — generous space even on 360px phones */}
        <button
          type="button"
          onClick={handleTitleTap}
          className="chat-btn flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-0.5 pr-1 text-left"
          aria-label={`View ${displayName}'s profile`}
        >
          <div className="relative shrink-0">
            <Avatar className="h-9 w-9 sm:h-10 sm:w-10 border border-border/80">
              <AvatarImage src={partner?.profileurl ?? ""} alt={displayName} />
              <AvatarFallback className="bg-secondary text-[13px] font-semibold text-foreground">
                {displayName.charAt(0)}
              </AvatarFallback>
            </Avatar>
            {isOnline && (
              <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center" aria-hidden="true">
                {!isAway && (
                  <span className="chat-online-halo absolute inset-0 rounded-full bg-online" />
                )}
                <span
                  className={`relative h-3 w-3 rounded-full border-2 border-card ${
                    isAway ? "bg-amber-500" : "bg-online"
                  }`}
                />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            {themeEffects?.headerDecoration === "marquee" ? (
              <div className="overflow-hidden">
                <h2 className="theme-marquee whitespace-nowrap text-[15px] font-semibold text-foreground">
                  {themedName}
                </h2>
              </div>
            ) : (
              <h2 className="truncate text-[15.5px] font-semibold leading-tight tracking-[-0.015em] text-foreground">
                {themedName}
              </h2>
            )}
            <div className="mt-0.5 truncate leading-tight">
              {themeEffects?.headerSubtitle && !partnerTyping && !partnerRecording && !partnerAwayMessage ? (
                <p className="truncate text-[12px] text-muted-foreground">{themeEffects.headerSubtitle}</p>
              ) : (
                <PresenceStatus
                  partner={partner}
                  partnerTyping={partnerTyping}
                  partnerRecording={partnerRecording}
                  partnerAwayMessage={partnerAwayMessage}
                />
              )}
            </div>
          </div>
        </button>

        {themeEffects?.themeId === "geocities" && (
          <div
            className="hidden sm:block rounded border border-border bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground tabular-nums"
            style={{ fontFamily: "'Comic Neue', cursive" }}
          >
            Visitors: {visitorSeed.current}
          </div>
        )}

        {/* Mobile actions: Search + always-visible Logout + compact overflow menu */}
        <div className="flex items-center gap-0.5 shrink-0 sm:hidden">
          <button
            type="button"
            onClick={onSearchToggle}
            aria-label="Search messages"
            className="chat-btn chat-btn-hover flex h-9 w-9 items-center justify-center rounded-full text-foreground/80"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
            className="chat-btn chat-btn-hover flex h-9 w-9 items-center justify-center rounded-full text-foreground/80"
          >
            <LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="More chat options"
              aria-expanded={menuOpen}
              className={`chat-btn flex h-9 w-9 items-center justify-center rounded-full ${
                menuOpen ? "bg-muted text-foreground" : "text-foreground/80 chat-btn-hover"
              }`}
            >
              <MoreVertical className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </button>

            {menuOpen && (
              <div
                className="chat-pop-in absolute right-0 top-11 z-50 min-w-[186px] origin-top-right overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-xl"
                role="menu"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onProfileToggle?.();
                  }}
                  className="chat-btn chat-btn-hover flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium text-foreground"
                >
                  <User className="h-4 w-4 text-muted-foreground" strokeWidth={1.8} />
                  Profile
                </button>
                {showImmersiveButton && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onImmersiveToggle?.();
                    }}
                    className="chat-btn chat-btn-hover flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium text-foreground"
                  >
                    {immersiveMode ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" strokeWidth={1.8} />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" strokeWidth={1.8} />
                    )}
                    {immersiveMode ? "Exit sky view" : "Sky view"}
                  </button>
                )}
                {showDecoyButton && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onDecoy?.();
                    }}
                    className="chat-btn chat-btn-hover flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium text-foreground"
                  >
                    <VenetianMask className="h-4 w-4 text-muted-foreground" strokeWidth={1.8} />
                    Quick hide
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Tablet/Desktop actions: full aligned row */}
        <div className="hidden sm:flex items-center gap-0.5 shrink-0">
          {showImmersiveButton && (
            <button
              type="button"
              onClick={onImmersiveToggle}
              aria-label={immersiveMode ? "Exit sky view" : "Sky view"}
              title={immersiveMode ? "Exit sky view" : "Sky view"}
              className="chat-btn chat-btn-hover flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground"
            >
              {immersiveMode ? (
                <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.8} />
              ) : (
                <Eye className="h-[18px] w-[18px]" strokeWidth={1.8} />
              )}
            </button>
          )}
          {showDecoyButton && (
            <button
              type="button"
              onClick={onDecoy}
              aria-label="Quick hide"
              title="Quick hide"
              className="chat-btn chat-btn-hover flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground"
            >
              <VenetianMask className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </button>
          )}
          <button
            type="button"
            onClick={onSearchToggle}
            aria-label="Search messages"
            title="Search"
            className="chat-btn chat-btn-hover flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="chat-btn chat-btn-hover flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground"
          >
            <LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </header>
  );
};

export default React.memo(ChatHeader);
