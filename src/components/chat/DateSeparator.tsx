import React from "react";
import { formatDateSeparator } from "@/lib/dateUtils";

interface DateSeparatorProps {
  date: string;
}

const DateSeparator: React.FC<DateSeparatorProps> = ({ date }) => (
  <div className="my-4 flex items-center justify-center">
    <span className="rounded-full border border-border/80 bg-card px-3 py-1 text-[11.5px] font-medium text-muted-foreground shadow-sm tabular-nums">
      {formatDateSeparator(date)}
    </span>
  </div>
);

export default React.memo(DateSeparator);
