import React, { useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface SchedulePickerProps {
  onSchedule: (date: Date) => void;
  onClose: () => void;
}

const SchedulePicker: React.FC<SchedulePickerProps> = ({ onSchedule }) => {
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [hours, setHours] = useState("09");
  const [minutes, setMinutes] = useState("00");

  const handleSchedule = () => {
    if (!date) return;
    const scheduled = new Date(date);
    scheduled.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
    if (scheduled <= new Date()) return;
    onSchedule(scheduled);
  };

  const isValid =
    Boolean(date) &&
    new Date(
      date!.getFullYear(),
      date!.getMonth(),
      date!.getDate(),
      parseInt(hours, 10),
      parseInt(minutes, 10),
    ) > new Date();

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xl">
      <div className="pr-8">
        <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
          Schedule message
        </h3>
      </div>

      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "h-11 w-full justify-start rounded-xl text-left text-[14px] font-normal",
              !date && "text-muted-foreground",
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
            {date ? format(date, "PPP") : <span>Pick a date</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={date}
            onSelect={setDate}
            disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
            initialFocus
            className={cn("p-3 pointer-events-auto")}
          />
        </PopoverContent>
      </Popover>

      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
        <select
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          aria-label="Hour"
          className="h-10 rounded-xl border border-border bg-secondary/70 px-3 text-[16px] sm:text-[14px] font-medium text-foreground tabular-nums"
        >
          {Array.from({ length: 24 }, (_, i) => (
            <option key={i} value={String(i).padStart(2, "0")}>
              {String(i).padStart(2, "0")}
            </option>
          ))}
        </select>
        <span className="font-semibold text-foreground">:</span>
        <select
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          aria-label="Minute"
          className="h-10 rounded-xl border border-border bg-secondary/70 px-3 text-[16px] sm:text-[14px] font-medium text-foreground tabular-nums"
        >
          {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
            <option key={m} value={String(m).padStart(2, "0")}>
              {String(m).padStart(2, "0")}
            </option>
          ))}
        </select>
      </div>

      <Button onClick={handleSchedule} disabled={!isValid} className="h-11 w-full rounded-xl text-[14px] font-semibold">
        Schedule
      </Button>
    </div>
  );
};

export default SchedulePicker;
