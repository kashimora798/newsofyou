import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Home, MessageCircle, Settings, Gamepad2 } from "lucide-react";

const tabs = [
  { path: "/home", label: "Home", icon: Home },
  { path: "/chat", label: "Chat", icon: MessageCircle },
  { path: "/games", label: "Games", icon: Gamepad2 },
  { path: "/settings", label: "Profile", icon: Settings },
] as const;

const BottomNav: React.FC = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Primary navigation"
      className="shrink-0 border-t border-border/80 bg-card/95 backdrop-blur-md safe-area-bottom"
    >
      <div className="mx-auto flex w-full max-w-md items-center justify-around px-2 py-1.5">
        {tabs.map((tab) => {
          const active = pathname === tab.path;
          return (
            <button
              key={tab.path}
              type="button"
              onClick={() => navigate(tab.path)}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-[64px] select-none touch-manipulation flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
              style={{
                transition:
                  "transform 130ms cubic-bezier(0.23, 1, 0.32, 1), color 130ms cubic-bezier(0.23, 1, 0.32, 1)",
              }}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full ${
                  active ? "bg-primary/10" : "bg-transparent"
                }`}
              >
                <tab.icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.1 : 1.75} />
              </span>
              <span className={`text-[11px] tracking-[-0.005em] ${active ? "font-semibold" : "font-medium"}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
