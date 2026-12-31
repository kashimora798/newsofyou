import React, { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircleQuestion } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const CACHE_KEY = "daily-question-cache";

const DailyQuestion: React.FC = () => {
  const [question, setQuestion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchQuestion = async () => {
      const today = new Date().toISOString().split("T")[0];
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed.date === today && parsed.question) {
            setQuestion(parsed.question);
            setLoading(false);
            return;
          }
        } catch {
          // Ignore malformed cache
        }
      }

      try {
        const { data, error } = await supabase.functions.invoke("ai-daily-question");
        if (error) throw error;
        if (data?.question) {
          setQuestion(data.question);
          localStorage.setItem(CACHE_KEY, JSON.stringify({ date: today, question: data.question }));
        }
      } catch (e) {
        console.error("Daily question error:", e);
        setQuestion("What is one small moment from today you want to remember?");
      } finally {
        setLoading(false);
      }
    };

    fetchQuestion();
  }, []);

  if (loading) {
    return (
      <div className="home-card p-4 sm:p-5 space-y-2.5" aria-busy="true">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-5 w-[88%]" />
        <Skeleton className="h-5 w-[64%]" />
      </div>
    );
  }

  return (
    <div className="home-card p-4 sm:p-5">
      <div className="mb-2.5 flex items-center gap-2">
        <MessageCircleQuestion className="h-[17px] w-[17px] text-primary" strokeWidth={1.75} />
        <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
          Today’s question
        </h3>
      </div>
      <p className="max-w-[54ch] text-[15.5px] sm:text-[16px] leading-relaxed text-foreground/90">
        {question}
      </p>
    </div>
  );
};

export default DailyQuestion;
