import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type AskSource = Tables<"messages"> & { why?: string };

export interface AskChatResult {
  mode: "ai" | "retrieval_only" | "empty";
  usedVector?: boolean;
  answer: string;
  sources: AskSource[];
  followups: string[];
  keywordsUsed: string[];
  privacyNote: string;
}

export interface IndexStatus {
  total: number;
  embedded: number;
  remaining: number;
  done: boolean;
}

export function useAskChat() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AskChatResult | null>(null);
  const [indexStatus, setIndexStatus] = useState<IndexStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const reqIdRef = useRef(0);
  const stopSyncRef = useRef(false);

  const ask = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    setQuestion(trimmed);
    setLoading(true);
    setError(null);
    const reqId = ++reqIdRef.current;

    try {
      const { data, error: fnErr } = await supabase.functions.invoke("ai-ask-chat", {
        body: { question: trimmed },
      });
      if (reqId !== reqIdRef.current) return;
      if (fnErr) throw fnErr;
      if (data?.error) throw new Error(data.error);
      setResult(data as AskChatResult);
    } catch (e: unknown) {
      if (reqId !== reqIdRef.current) return;
      setResult(null);
      setError(e instanceof Error ? e.message : "Could not ask your chat right now.");
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, []);

  const checkIndexStatus = useCallback(async () => {
    try {
      const { data, error: fnErr } = await supabase.functions.invoke("ai-embed-chunks", {
        body: { statusOnly: true },
      });
      if (fnErr) return;
      if (data?.error) {
        setSyncError(data.error);
        return;
      }
      setSyncError(null);
      setIndexStatus(data as IndexStatus);
    } catch {
      // silent — status check is optional
    }
  }, []);

  const runIndexSync = useCallback(async () => {
    if (syncing) return;
    stopSyncRef.current = false;
    setSyncing(true);
    setSyncError(null);

    try {
      let first = true;
      while (!stopSyncRef.current) {
        const { data, error: fnErr } = await supabase.functions.invoke("ai-embed-chunks", {
          body: { batchSize: 80, refreshRecent: first },
        });
        first = false;
        if (fnErr) throw fnErr;
        if (data?.error) throw new Error(data.error);

        const remaining = Number(data?.remaining ?? 0);
        setIndexStatus((prev) => {
          const total = prev?.total ?? remaining + Number(data?.embedded ?? 0);
          return {
            total,
            embedded: Math.max(0, total - remaining),
            remaining,
            done: Boolean(data?.done || remaining === 0),
          };
        });

        if (data?.done || remaining === 0 || Number(data?.embedded ?? 0) === 0) break;
        await new Promise((r) => setTimeout(r, 200));
      }
    } catch (e: unknown) {
      setSyncError(e instanceof Error ? e.message : "Could not sync embeddings.");
    } finally {
      setSyncing(false);
    }
  }, [syncing]);

  const stopIndexSync = useCallback(() => {
    stopSyncRef.current = true;
  }, []);

  const reset = useCallback(() => {
    reqIdRef.current += 1;
    setQuestion("");
    setResult(null);
    setError(null);
    setLoading(false);
  }, []);

  return {
    question,
    setQuestion,
    loading,
    error,
    result,
    indexStatus,
    syncing,
    syncError,
    ask,
    checkIndexStatus,
    runIndexSync,
    stopIndexSync,
    reset,
  };
}
