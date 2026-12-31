import React from "react";
import { Mic } from "lucide-react";

interface TypingIndicatorProps {
  themeText?: string;
  isRecording?: boolean;
}

const TypingIndicator: React.FC<TypingIndicatorProps> = ({ themeText, isRecording }) => (
  <div className="chat-panel-in mt-2.5 flex justify-start">
    <div className="bubble-shadow-partner rounded-[18px] rounded-bl-[6px] bg-bubble-partner px-3.5 py-2.5">
      {isRecording ? (
        <div className="flex items-center gap-2 text-[12.5px] font-medium text-rose-500">
          <Mic className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span className="text-foreground/85">Recording audio…</span>
          <div className="flex h-3 items-center gap-0.5" aria-hidden="true">
            {[0, 0.14, 0.28, 0.42, 0.56].map((delay, i) => (
              <span
                key={i}
                className="chat-rec-bar h-full w-1 rounded-full bg-rose-500"
                style={{ animationDelay: `${delay}s` }}
              />
            ))}
          </div>
        </div>
      ) : themeText && themeText !== "typing..." ? (
        <p className="theme-typing-text text-[12.5px] font-medium text-muted-foreground">{themeText}</p>
      ) : (
        <div className="flex h-4 items-center gap-1.5" aria-label="Typing">
          {[0, 0.18, 0.36].map((delay, i) => (
            <span
              key={i}
              className="chat-typing-dot h-[6.5px] w-[6.5px] rounded-full bg-muted-foreground/60"
              style={{ animationDelay: `${delay}s` }}
            />
          ))}
        </div>
      )}
    </div>
  </div>
);

export default TypingIndicator;
