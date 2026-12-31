import React from "react";
import { ChevronDown } from "lucide-react";

interface ScrollToBottomProps {
  onClick: () => void;
  unreadCount?: number;
}

const ScrollToBottom: React.FC<ScrollToBottomProps> = ({ onClick, unreadCount }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="Scroll to latest messages"
    className="chat-scroll-btn-in chat-btn chat-btn-hover absolute bottom-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md"
  >
    {unreadCount && unreadCount > 0 ? (
      <span className="absolute -right-1 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground tabular-nums">
        {unreadCount}
      </span>
    ) : null}
    <ChevronDown className="h-[18px] w-[18px]" strokeWidth={2} />
  </button>
);

export default ScrollToBottom;
