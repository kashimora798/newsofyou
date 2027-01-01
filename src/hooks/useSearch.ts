import { useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type SearchResult = Tables<"messages">;

const PAGE_SIZE = 100;
const LOAD_ALL_CHUNK = 500;

/**
 * Escapes PostgREST filter syntax characters so punctuation/commas/parentheses
 * in a search term never break the `.or(...)` query.
 */
function buildSearchFilter(rawTerm: string): string {
  const term = rawTerm.trim();
  const safe = term.replace(/[\\%_(),."']/g, (ch) => {
    if (ch === "%" || ch === "_" || ch === "\\") return `\\${ch}`;
    return " ";
  }).trim();

  const clauses = [
    `content.ilike.%${safe}%`,
    `transcript.ilike.%${safe}%`,
    `link_title.ilike.%${safe}%`,
    `link_description.ilike.%${safe}%`,
    `file_name.ilike.%${safe}%`,
    `username.ilike.%${safe}%`,
  ];
  if (/^[a-z0-9-]{2,24}$/i.test(safe)) {
    clauses.push(`image_tags.cs.{${safe.toLowerCase()}}`);
  }

  const lower = term.toLowerCase();
  if (/^(photo|photos|image|images|pic|pics)$/.test(lower)) {
    clauses.push("image_url.not.is.null");
  } else if (/^(video|videos|vid)$/.test(lower)) {
    clauses.push("video.eq.true");
  } else if (/^(voice|audio|note|notes)$/.test(lower)) {
    clauses.push("message_type.eq.voice_note", "message_type.eq.audio");
  } else if (/^(gif|gifs)$/.test(lower)) {
    clauses.push("message_type.eq.gif");
  } else if (/^(sticker|stickers)$/.test(lower)) {
    clauses.push("message_type.eq.sticker");
  } else if (/^(file|files|doc|docs|pdf)$/.test(lower)) {
    clauses.push("message_type.eq.file");
  }

  return clauses.join(",");
}

export function useSearch() {
  const [results, setResults] = useState<SearchResult[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");

  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const reqIdRef = useRef(0);
  const activeFilterRef = useRef("");
  const resultsLenRef = useRef(0);
  resultsLenRef.current = results.length;

  const search = useCallback((q: string) => {
    setQuery(q);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!q.trim()) {
      reqIdRef.current += 1;
      activeFilterRef.current = "";
      setResults([]);
      setTotalCount(0);
      setSearching(false);
      setLoadingMore(false);
      return;
    }

    const reqId = ++reqIdRef.current;
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      setLoadingMore(false);
      const filter = buildSearchFilter(q);
      activeFilterRef.current = filter;

      const { data, count, error } = await supabase
        .from("messages")
        .select("*", { count: "exact" })
        .or(filter)
        .order("created_at", { ascending: false })
        .range(0, PAGE_SIZE - 1);

      if (reqId !== reqIdRef.current) return;
      if (error) {
        console.warn("[useSearch] search error:", error);
        setResults([]);
        setTotalCount(0);
      } else {
        setResults((data ?? []) as SearchResult[]);
        setTotalCount(count ?? (data?.length ?? 0));
      }
      setSearching(false);
    }, 180);
  }, []);

  const loadMore = useCallback(async () => {
    const filter = activeFilterRef.current;
    if (!filter || loadingMore || searching) return;
    const reqId = reqIdRef.current;
    const from = resultsLenRef.current;

    setLoadingMore(true);
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .or(filter)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (reqId !== reqIdRef.current) return;
    if (!error && data && data.length > 0) {
      setResults((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const next = [...prev];
        for (const row of data as SearchResult[]) {
          if (!seen.has(row.id)) next.push(row);
        }
        return next;
      });
    }
    setLoadingMore(false);
  }, [loadingMore, searching]);

  /** Fetches every remaining matching message across pages so nothing is ever cut off. */
  const loadAll = useCallback(async () => {
    const filter = activeFilterRef.current;
    if (!filter || loadingMore || searching) return;
    const reqId = reqIdRef.current;

    setLoadingMore(true);
    let offset = resultsLenRef.current;
    const gathered: SearchResult[] = [];

    while (reqId === reqIdRef.current) {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .or(filter)
        .order("created_at", { ascending: false })
        .range(offset, offset + LOAD_ALL_CHUNK - 1);

      if (reqId !== reqIdRef.current || error || !data || data.length === 0) break;
      gathered.push(...(data as SearchResult[]));
      offset += data.length;
      if (data.length < LOAD_ALL_CHUNK) break;
    }

    if (reqId === reqIdRef.current && gathered.length > 0) {
      setResults((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const next = [...prev];
        for (const row of gathered) {
          if (!seen.has(row.id)) next.push(row);
        }
        return next;
      });
    }
    if (reqId === reqIdRef.current) setLoadingMore(false);
  }, [loadingMore, searching]);

  const clear = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    reqIdRef.current += 1;
    activeFilterRef.current = "";
    setQuery("");
    setResults([]);
    setTotalCount(0);
    setSearching(false);
    setLoadingMore(false);
  }, []);

  const hasMore = results.length < totalCount;

  return {
    results,
    totalCount,
    hasMore,
    searching,
    loadingMore,
    query,
    search,
    loadMore,
    loadAll,
    clear,
  };
}
