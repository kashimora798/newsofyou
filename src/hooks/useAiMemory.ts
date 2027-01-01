import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type MemoryCategory = "likes" | "dislikes" | "important" | "date" | "other";
export type ComposeMode = "improve" | "softer" | "shorten" | "playful" | "to_english" | "to_hinglish";

export interface AiMemory {
  id: string;
  owner_user_id: string;
  subject_user_id: string;
  fact: string;
  category: MemoryCategory;
  source: "manual" | "auto";
  confidence: number;
  source_message_id?: string | null;
  created_at: string;
}

export interface MemoryContradiction {
  ids: [string, string];
  reason: string;
  kind: "conflict" | "duplicate";
}

export function useAiMemory() {
  const { user } = useAuth();
  const [memories, setMemories] = useState<AiMemory[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMemories = useCallback(async () => {
    const { data } = await (supabase as any)
      .from("ai_memories")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setMemories(data as AiMemory[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchMemories();
  }, [fetchMemories]);

  const remember = useCallback(
    async (fact: string, subjectUserId: string, category: MemoryCategory = "other", sourceMessageId?: string) => {
      if (!user) return { error: new Error("Not signed in") };
      const { error } = await (supabase as any).from("ai_memories").insert({
        owner_user_id: user.id,
        subject_user_id: subjectUserId,
        fact: fact.slice(0, 200),
        category,
        source: "manual",
        confidence: 1.0,
        source_message_id: sourceMessageId ?? null,
      });
      if (!error) void fetchMemories();
      return { error };
    },
    [user, fetchMemories],
  );

  const forget = useCallback(
    async (id: string) => {
      await (supabase as any).from("ai_memories").delete().eq("id", id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    },
    [],
  );

  const autoExtract = useCallback(
    async (partnerId: string | undefined) => {
      const { data, error } = await supabase.functions.invoke("ai-memory-extract", {
        body: { partnerId },
      });
      if (!error) void fetchMemories();
      return { added: (data as { added?: number } | null)?.added ?? 0, error };
    },
    [fetchMemories],
  );

  const auditContradictions = useCallback(async (): Promise<{
    contradictions: MemoryContradiction[];
    checked: number;
    error: Error | null;
  }> => {
    try {
      const { data, error } = await supabase.functions.invoke("ai-memory-audit");
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return {
        contradictions: (data?.contradictions ?? []) as MemoryContradiction[],
        checked: Number(data?.checked ?? 0),
        error: null,
      };
    } catch (e: unknown) {
      return {
        contradictions: [],
        checked: 0,
        error: e instanceof Error ? e : new Error("Audit failed"),
      };
    }
  }, []);

  return { memories, loading, remember, forget, autoExtract, auditContradictions, refetch: fetchMemories };
}

/** Rewrite or suggest a draft message using optional tone/translation modes. */
export async function fetchComposeHelp(
  draft: string,
  partnerId: string | undefined,
  mode: ComposeMode = "improve",
) {
  const { data, error } = await supabase.functions.invoke("ai-compose-help", {
    body: { draft, partnerId, mode },
  });
  if (error) return { suggestion: null as string | null, error };
  if ((data as { error?: string } | null)?.error) {
    return { suggestion: null as string | null, error: new Error((data as { error: string }).error) };
  }
  return { suggestion: ((data as { suggestion?: string } | null)?.suggestion ?? null) as string | null, error: null };
}
